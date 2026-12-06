import os
import sys
import unittest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
os.environ.setdefault("JWT_SECRET_KEY", "test_secret")
os.environ.setdefault("JWT_ALGORITHM", "HS256")
os.environ.setdefault("JWT_EXPIRATION_MINUTES", "60")
os.environ.setdefault("STRIPE_SECRET_KEY", "sk_test_123")
os.environ.setdefault("GOOGLE_CLIENT_ID", "test_client_id")
os.environ.setdefault("GOOGLE_CLIENT_SECRET", "test_client_secret")
os.environ.setdefault("DB_NAME", "test_db")

sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from backend import server
from backend.models_spotlight import (
    UNDERGROUND_SLUG_MAX,
    UndergroundClaimRequest,
    UndergroundProfileCreate,
    UndergroundProfileUpdate,
    underground_slugify,
)
from backend.services import underground as ug


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows

    def sort(self, *_args, **_kwargs):
        return self

    async def to_list(self, *_args, **_kwargs):
        return list(self.rows)


def _profile(**over):
    doc = {
        "id": "p1", "slug": "lil-ghost", "username": "Lil Ghost", "avatar_url": "https://img.example.com/a.png",
        "banner_url": "", "bio": "Dark trap from Vallejo", "social_links": {"instagram": "https://instagram.com/lilghost"},
        "tags": ["trap"], "top_beat_url": "https://www.youtube.com/watch?v=abc123def45", "samples": [],
        "hidden": False, "position": 0, "claimed_by": None, "created_at": datetime(2026, 12, 1, tzinfo=timezone.utc),
    }
    doc.update(over)
    return doc


class TestUndergroundHelpers(unittest.TestCase):
    def test_slugify(self):
        self.assertEqual(underground_slugify("  Lil Ghost!! Beats "), "lil-ghost-beats")
        self.assertEqual(underground_slugify("***"), "")
        long_name = "x" * (UNDERGROUND_SLUG_MAX + 20)
        self.assertEqual(len(underground_slugify(long_name)), UNDERGROUND_SLUG_MAX)
        body = UndergroundProfileUpdate(slug="a" * UNDERGROUND_SLUG_MAX)
        self.assertEqual(body.slug, "a" * UNDERGROUND_SLUG_MAX)
        with self.assertRaises(Exception):
            UndergroundProfileUpdate(slug="a" * (UNDERGROUND_SLUG_MAX + 1))

    def test_unclaimed_card_is_verified_and_not_a_real_user(self):
        card = ug.card(_profile())
        self.assertEqual(card["user_id"], "underground:p1")
        self.assertEqual(card["verification_status"], "approved")
        self.assertTrue(card["underground"])
        self.assertFalse(card["claimed"])
        self.assertEqual(card["share_path"], "/underground/lil-ghost")
        server.ProducerProfile(**{k: v for k, v in card.items() if v is not None})

    def test_claimed_card_shows_owners_live_profile(self):
        owner = {"user_id": "u1", "username": "lilghost", "bio": "My own bio", "avatar_url": "data:image/png;base64,AA==",
                 "top_beat": {"kind": "audio", "url": "https://api.example.com/top-beat/audio/u1"}}
        card = ug.card(_profile(claimed_by="u1"), owner)
        self.assertEqual(card["user_id"], "u1")
        self.assertEqual(card["bio"], "My own bio")
        self.assertEqual(card["top_beat_url"], "https://api.example.com/top-beat/audio/u1")
        self.assertTrue(card["claimed"])

    def test_claim_copies_only_into_empty_fields(self):
        own = {"bio": "", "avatar_url": "data:image/svg+xml;utf8,x", "tags": ["drill"],
               "social_links": {"instagram": "https://instagram.com/mine"}}
        doc = _profile(social_links={"instagram": "https://instagram.com/lilghost", "youtube": "https://youtube.com/@lg"})
        updates = ug.claim_profile_updates(doc, own)
        self.assertEqual(updates["bio"], "Dark trap from Vallejo")
        self.assertEqual(updates["avatar_url"], doc["avatar_url"])
        self.assertNotIn("tags", updates)
        self.assertEqual(updates["social_links"]["instagram"], "https://instagram.com/mine")
        self.assertEqual(updates["social_links"]["youtube"], "https://youtube.com/@lg")
        self.assertEqual(ug.needs_top_beat(doc, own), doc["top_beat_url"])
        self.assertIsNone(ug.needs_top_beat(doc, {"top_beat_url": "https://youtube.com/watch?v=mine"}))

    def test_models_clean_links_and_validate(self):
        body = UndergroundProfileCreate(username="  Lil   Ghost ", samples=[{"title": "", "url": "soundcloud.com/lg/x"}])
        self.assertEqual(body.username, "Lil Ghost")
        self.assertEqual(body.samples[0].url, "https://soundcloud.com/lg/x")
        with_traktrain = UndergroundProfileCreate(
            username="ok",
            social_links={"traktrain": "traktrain.com/ok"},
        )
        self.assertEqual(with_traktrain.social_links["traktrain"], "https://traktrain.com/ok")
        with self.assertRaises(Exception):
            UndergroundProfileUpdate(slug="Bad Slug!")
        with self.assertRaises(Exception):
            UndergroundProfileUpdate(samples=[{"url": "javascript:alert(1)"}])
        with self.assertRaises(Exception):
            UndergroundClaimRequest(message="hi")
        self.assertEqual(UndergroundClaimRequest(message="It's me, check my IG", proof_url="").proof_url, None)


class TestUndergroundRoutes(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = MagicMock()
        self.profiles = MagicMock()
        self.claims = MagicMock()
        self.db.__getitem__.side_effect = lambda name: {ug.PROFILES: self.profiles, ug.CLAIMS: self.claims}[name]
        server.db = self.db
        server._invalidate_underground_cache()
        self.admin = {"id": "admin_1", "username": "admin"}
        self.user = {"id": "u1", "username": "lilghost"}

    async def test_admin_routes_require_admin(self):
        with patch("backend.server._is_admin_user", return_value=False):
            with self.assertRaises(server.HTTPException) as cm:
                await server.admin_list_underground(current_user=self.user)
        self.assertEqual(cm.exception.status_code, 403)

    async def test_create_makes_unique_slug(self):
        self.profiles.find_one = AsyncMock(side_effect=[{"id": "other"}, None])
        self.profiles.insert_one = AsyncMock()
        self.claims.count_documents = AsyncMock(return_value=0)
        with patch("backend.server._is_admin_user", return_value=True):
            out = await server.admin_create_underground(UndergroundProfileCreate(username="Lil Ghost"), current_user=self.admin)
        self.assertEqual(out["slug"], "lil-ghost-2")
        self.assertFalse(out["claimed"])
        saved = self.profiles.insert_one.await_args.args[0]
        self.assertEqual(saved["created_by"], "admin_1")

    async def test_claimed_profile_only_allows_hide_and_move(self):
        self.profiles.find_one = AsyncMock(return_value=_profile(claimed_by="u1"))
        with patch("backend.server._is_admin_user", return_value=True):
            with self.assertRaises(server.HTTPException) as cm:
                await server.admin_update_underground("p1", UndergroundProfileUpdate(bio="new"), current_user=self.admin)
        self.assertEqual(cm.exception.status_code, 409)

    async def test_claim_rejects_already_claimed(self):
        self.profiles.find_one = AsyncMock(return_value=_profile(claimed_by="someone"))
        with self.assertRaises(server.HTTPException) as cm:
            await server.claim_underground_producer("lil-ghost", UndergroundClaimRequest(message="This is really me"), current_user=self.user)
        self.assertEqual(cm.exception.status_code, 409)

    async def test_claim_creates_pending_request(self):
        self.profiles.find_one = AsyncMock(side_effect=[_profile(), None])
        self.claims.find_one = AsyncMock(return_value=None)
        self.claims.insert_one = AsyncMock()
        out = await server.claim_underground_producer(
            "lil-ghost", UndergroundClaimRequest(message="This is really me", proof_url="instagram.com/p/1"), current_user={"id": "u9", "username": "x"}
        )
        self.assertEqual(out["claim"]["status"], "pending")
        saved = self.claims.insert_one.await_args.args[0]
        self.assertEqual(saved["proof_url"], "https://instagram.com/p/1")
        self.assertEqual(saved["user_id"], "u9")

    async def test_approve_links_profile_and_verifies_producer(self):
        claim = {"id": "c1", "profile_id": "p1", "user_id": "u1", "status": "pending"}
        self.claims.find_one = AsyncMock(return_value=claim)
        self.claims.update_many = AsyncMock()
        self.claims.update_one = AsyncMock()
        self.profiles.find_one = AsyncMock(side_effect=[_profile(), None])
        self.profiles.update_one = AsyncMock(return_value=MagicMock(matched_count=1))
        self.db.users.find_one = AsyncMock(return_value={"id": "u1", "username": "lilghost"})
        self.db.producer_profiles.find_one = AsyncMock(return_value={"user_id": "u1", "bio": ""})
        self.db.producer_profiles.update_one = AsyncMock()
        self.db.producer_stats_cache.delete_many = AsyncMock()
        with patch("backend.server._is_admin_user", return_value=True), \
                patch("backend.server._apply_top_beat_url_from_profile_form", new=AsyncMock()) as top_beat, \
                patch("backend.server._patch_spotlight_cache_profile", new=AsyncMock()):
            out = await server.admin_review_underground_claim(
                "c1", server.UndergroundClaimReview(action="approve"), current_user=self.admin
            )
        self.assertEqual(out["claim"]["status"], "approved")
        link = self.profiles.update_one.await_args.args[1]["$set"]
        self.assertEqual(link["claimed_by"], "u1")
        own = self.db.producer_profiles.update_one.await_args.args[1]["$set"]
        self.assertEqual(own["verification_status"], "approved")
        self.assertEqual(own["bio"], "Dark trap from Vallejo")
        top_beat.assert_awaited_once()
        self.claims.update_many.assert_awaited_once()

    async def test_approve_fails_when_someone_else_got_it(self):
        self.claims.find_one = AsyncMock(return_value={"id": "c1", "profile_id": "p1", "user_id": "u1", "status": "pending"})
        self.profiles.find_one = AsyncMock(return_value=_profile(claimed_by="u2"))
        with patch("backend.server._is_admin_user", return_value=True):
            with self.assertRaises(server.HTTPException) as cm:
                await server.admin_review_underground_claim("c1", server.UndergroundClaimReview(action="approve"), current_user=self.admin)
        self.assertEqual(cm.exception.status_code, 409)

    async def test_public_list_hides_nothing_extra_and_orders(self):
        self.profiles.find = MagicMock(return_value=FakeCursor([_profile(id="p2", slug="b", position=5), _profile()]))
        out = await server.list_underground_producers()
        self.assertEqual([p["underground_slug"] for p in out["producers"]], ["lil-ghost", "b"])
        self.assertEqual(self.profiles.find.call_args.args[0], {"hidden": {"$ne": True}})


if __name__ == "__main__":
    unittest.main()
