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
from backend.services import producer_page as pp
from backend.services import underground as ug


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows

    def sort(self, *_args, **_kwargs):
        return self

    async def to_list(self, *_args, **_kwargs):
        return list(self.rows)


PROFILE = {
    "user_id": "u1",
    "username": "lilghost",
    "avatar_url": "https://img.example.com/a.png",
    "bio": "Dark trap",
    "social_links": {"youtube": "https://www.youtube.com/@lilghost", "instagram": "javascript:alert(1)"},
    "tags": ["trap"],
    "verification_status": "approved",
    "verification_note": "private admin note",
    "verification_application": {"reason": "private"},
    "youtube_channel_id": "UCabcdefghijklmnopqrstuv",
}

STATS = {
    "stats": {"descriptions_created": 40, "audio_uploads": 12},
    "top_beats": [{"title": "Night", "url": "https://www.youtube.com/watch?v=abc"}],
    "channel": {
        "connected": True,
        "name": "James Real Name",
        "performance": {"subscriber_count": 1200, "total_views": 50000, "total_videos": 30, "title": "Lil Ghost Beats"},
    },
    "channel_top_beats": [{"title": "Night", "url": "https://www.youtube.com/watch?v=abc", "views": 900, "likes": 40}],
    "channel_uploads": [
        {"title": "Night", "url": "https://www.youtube.com/watch?v=abc", "views": 900, "likes": 40, "thumbnail": "https://i.ytimg.com/x.jpg"},
        {"title": "Bad link", "url": "http://evil.example.com"},
    ],
}


class TestProducerPageHelpers(unittest.TestCase):
    def test_page_path_encodes_name(self):
        self.assertEqual(pp.page_path("lil ghost/x"), "/producer/lil%20ghost%2Fx")
        self.assertEqual(pp.page_path("lilghost"), "/producer/lilghost")

    def test_clean_handle(self):
        self.assertEqual(pp.clean_handle(" lilghost "), "lilghost")
        self.assertEqual(pp.clean_handle("a/b"), "")
        self.assertEqual(pp.clean_handle("x" * 65), "")

    def test_public_profile_keeps_private_fields_off(self):
        card = pp.public_profile(PROFILE)
        for key in ("verification_note", "verification_application", "youtube_channel_id", "email"):
            self.assertNotIn(key, card)
        self.assertTrue(card["verified"])
        self.assertEqual(card["social_links"], {"youtube": "https://www.youtube.com/@lilghost"})

    def test_youtube_section_uses_public_channel_numbers_only(self):
        section = pp.youtube_section(PROFILE, STATS, [{"day": "2026-12-07", "subscribers": 1190, "views": 49000, "videos": 30}])
        self.assertEqual(section["title"], "Lil Ghost Beats")
        self.assertEqual(section["subscribers"], 1200)
        self.assertEqual(len(section["uploads"]), 1)  # the http:// link is dropped
        self.assertEqual(section["history"][0]["day"], "2026-12-07")
        self.assertNotIn("James Real Name", str(section))

    def test_no_channel_means_no_section(self):
        self.assertIsNone(pp.youtube_section(PROFILE, {"channel": {"connected": False}}, []))

    def test_channel_url_falls_back_to_channel_id(self):
        self.assertEqual(pp.channel_url({"youtube_channel_id": "UCabcdefghijklmnopqrstuv"}), "https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv")
        self.assertIsNone(pp.channel_url({"youtube_channel_id": "../../x"}))

    def test_snapshot(self):
        now = datetime(2026, 12, 8, 3, tzinfo=timezone.utc)
        row = pp.snapshot("u1", {"subscriber_count": 5, "total_views": 10, "total_videos": 2}, now)
        self.assertEqual(row["day"], "2026-12-08")
        self.assertIsNone(pp.snapshot("u1", {"subscriber_count": 0}, now))
        self.assertIsNone(pp.snapshot("u1", {}, now))

    def test_history_sorted_and_capped(self):
        rows = [{"day": f"2026-{m:02d}-{d:02d}", "subscribers": d} for m in (8, 9, 10, 11) for d in range(1, 29)]
        rows.append({"day": "bad"})
        history = pp.clean_history(list(reversed(rows)))
        self.assertEqual(len(history), pp.HISTORY_DAYS)
        self.assertEqual(history[-1]["day"], "2026-11-28")

    def test_rank(self):
        payload = {"all_producers": [{"user_id": "a"}, {"user_id": "u1"}]}
        self.assertEqual(pp.spotlight_rank(payload, "u1"), 2)
        self.assertIsNone(pp.spotlight_rank(payload, "zzz"))

    def test_build_page_leaves_usage_counts_off(self):
        page = pp.build_page(profile=PROFILE, stats_payload=STATS, history=[], member_since=None, rank=3, underground_slug="lil-ghost")
        self.assertEqual(page["page_path"], "/producer/lilghost")
        self.assertEqual(page["underground_path"], "/underground/lil-ghost")
        self.assertNotIn("descriptions_created", str(page))
        self.assertNotIn("audio_uploads", str(page))


class TestProducerPageRoute(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = MagicMock()
        self.history = MagicMock()
        self.ug_profiles = MagicMock()
        self.db.__getitem__.side_effect = lambda name: {pp.HISTORY: self.history, ug.PROFILES: self.ug_profiles}[name]
        server.db = self.db
        server._rate_limit_buckets.clear() if hasattr(server, "_rate_limit_buckets") else None
        self.request = MagicMock()
        self.request.client.host = "1.2.3.4"
        self.request.headers = {}

    async def test_unknown_name_is_404(self):
        self.db.users.find_one = AsyncMock(return_value=None)
        self.db.users.find = MagicMock(return_value=FakeCursor([]))
        with self.assertRaises(server.HTTPException) as cm:
            await server.get_producer_page("nobody", self.request, MagicMock())
        self.assertEqual(cm.exception.status_code, 404)

    async def test_unpicked_name_gets_no_page(self):
        self.db.users.find_one = AsyncMock(return_value={"id": "u1", "username": "jamesgarcia", "needs_producer_name": True})
        with self.assertRaises(server.HTTPException) as cm:
            await server.get_producer_page("jamesgarcia", self.request, MagicMock())
        self.assertEqual(cm.exception.status_code, 404)

    async def test_case_insensitive_match_only_when_one_account(self):
        self.db.users.find_one = AsyncMock(return_value=None)
        self.db.users.find = MagicMock(return_value=FakeCursor([{"id": "a"}, {"id": "b"}]))
        self.assertIsNone(await server._find_page_producer("LilGhost"))

    async def test_page_payload(self):
        user = {"id": "u1", "username": "lilghost", "created_at": datetime(2026, 11, 1, tzinfo=timezone.utc)}
        self.db.users.find_one = AsyncMock(return_value=user)
        self.db.producer_profiles.find_one = AsyncMock(return_value=dict(PROFILE))
        self.db.growth_streaks.find_one = AsyncMock(return_value={"current_streak": 4})
        self.db.spotlight_cache.find_one = AsyncMock(return_value={"payload": {"all_producers": [{"user_id": "u1"}]}})
        self.history.find = MagicMock(return_value=FakeCursor([{"day": "2026-12-07", "subscribers": 1100, "views": 1, "videos": 1}]))
        self.ug_profiles.find_one = AsyncMock(return_value=None)
        built = server.ProducerProfile(user_id="u1", username="lilghost", spotlight_tier="Silver", current_streak=4)
        with patch("backend.server._build_spotlight_profiles", AsyncMock(return_value=[built])), \
             patch("backend.server._producer_stats_payload_cached", AsyncMock(return_value=STATS)):
            page = await server.get_producer_page("lilghost", self.request, MagicMock())
        self.assertEqual(page["rank"], 1)
        self.assertEqual(page["profile"]["spotlight_tier"], "Silver")
        self.assertEqual(page["youtube"]["subscribers"], 1200)
        self.assertEqual(page["youtube"]["url"], "https://www.youtube.com/@lilghost")
        self.assertNotIn("private", str(page))


if __name__ == "__main__":
    unittest.main()


def test_placeholder_top_beat_title_takes_the_real_title():
    page = pp.build_page(
        profile={
            "user_id": "u1",
            "username": "alx",
            "top_beat": {"kind": "youtube", "url": "https://www.youtube.com/watch?v=YbwkO9a6dFQ", "title": "Top beat"},
        },
        stats_payload={"top_beats": [{"title": "Kilos", "url": "https://youtu.be/YbwkO9a6dFQ"}]},
        history=[],
        member_since=None,
        rank=1,
    )
    assert page["profile"]["top_beat"]["title"] == "Kilos"


def test_real_top_beat_title_is_kept():
    page = pp.build_page(
        profile={
            "user_id": "u1",
            "username": "alx",
            "top_beat": {"kind": "youtube", "url": "https://www.youtube.com/watch?v=YbwkO9a6dFQ", "title": "My pick"},
        },
        stats_payload={"top_beats": [{"title": "Kilos", "url": "https://www.youtube.com/watch?v=YbwkO9a6dFQ"}]},
        history=[],
        member_since=None,
        rank=1,
    )
    assert page["profile"]["top_beat"]["title"] == "My pick"
