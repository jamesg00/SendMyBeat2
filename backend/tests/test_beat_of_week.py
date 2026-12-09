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

from pydantic import ValidationError

from backend import server
from backend.models_spotlight import BeatOfWeekRequest
from backend.services import beat_of_week as bow

VID = "dQw4w9WgXcQ"


class TestYouTubeLinks(unittest.TestCase):
    def test_accepts_video_links(self):
        for url in (
            f"https://www.youtube.com/watch?v={VID}",
            f"youtube.com/watch?v={VID}&t=30s",
            f"https://youtu.be/{VID}?si=abc",
            f"https://m.youtube.com/watch?v={VID}",
            f"https://music.youtube.com/watch?v={VID}",
            f"https://www.youtube.com/shorts/{VID}",
            f"https://www.youtube.com/embed/{VID}",
            f"https://www.youtube.com/live/{VID}",
            f"http://youtube.com/watch?feature=share&v={VID}",
        ):
            self.assertEqual(bow.youtube_video_id(url), VID, url)

    def test_rejects_everything_else(self):
        for url in (
            "",
            "https://www.youtube.com/@producer",
            "https://www.youtube.com/playlist?list=PL123",
            f"https://evil.com/watch?v={VID}",
            f"https://youtube.com.evil.com/watch?v={VID}",
            "https://www.youtube.com/watch?v=short",
            f"javascript:alert(1)//youtu.be/{VID}",
            "https://soundcloud.com/someone/beat",
        ):
            self.assertIsNone(bow.youtube_video_id(url), url)

    def test_request_model_validates_link(self):
        BeatOfWeekRequest(user_id="u1", youtube_url=f"https://youtu.be/{VID}")
        with self.assertRaises(ValidationError):
            BeatOfWeekRequest(user_id="u1", youtube_url="https://soundcloud.com/x/y")


class TestEmail(unittest.TestCase):
    def test_email_says_team_picked_it_and_links_video(self):
        mail = bow.congrats_email(username="Lil Ghost", video_id=VID, title="Midnight", note="Crazy bounce on this one")
        self.assertIn("Beat of the Week", mail["subject"])
        self.assertIn("Midnight", mail["subject"])
        for part in (mail["text"], mail["html"]):
            self.assertIn("picked", part)
            self.assertIn("specifically", part)
            self.assertIn(f"https://www.youtube.com/watch?v={VID}", part)
            self.assertIn("Crazy bounce on this one", part)
        self.assertIn("https://www.sendmybeat.com/icon-512.png", mail["html"])
        self.assertIn(f"https://i.ytimg.com/vi/{VID}/mqdefault.jpg", mail["html"])

    def test_email_escapes_names(self):
        mail = bow.congrats_email(username="<script>x</script>", video_id=VID, title='a"b<i>')
        self.assertNotIn("<script>x", mail["html"])
        self.assertNotIn("<i>", mail["html"])

    def test_mask_email(self):
        self.assertEqual(bow.mask_email("james@gmail.com"), "j***@gmail.com")
        self.assertIsNone(bow.mask_email(""))


class TestRoutes(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = MagicMock()
        self.col = MagicMock()
        self.db.__getitem__.side_effect = lambda name: {bow.COLLECTION: self.col}[name]
        self.db.users.find_one = AsyncMock(side_effect=self._user)
        self.db.producer_profiles.find_one = AsyncMock(return_value={"username": "Lil Ghost", "avatar_url": ""})
        self.db.youtube_connections.find_one = AsyncMock(return_value=None)
        self.col.update_many = AsyncMock(return_value=MagicMock(modified_count=1))
        self.col.insert_one = AsyncMock()
        server.db = self.db
        server._invalidate_beat_of_week_cache()
        self.admin = {"id": "admin_1", "username": "admin"}
        self.email = "ghost@example.com"
        self.opt_in = True

    async def _user(self, query, *_args, **_kwargs):
        if query.get("id") != "u1":
            return None
        return {"id": "u1", "username": "lilghost", "email": self.email, "email_opt_in": self.opt_in}

    async def test_requires_admin(self):
        with patch("backend.server._is_admin_user", return_value=False):
            with self.assertRaises(server.HTTPException) as cm:
                await server.admin_set_beat_of_week(BeatOfWeekRequest(user_id="u1", youtube_url=f"youtu.be/{VID}"), current_user={"id": "x"})
        self.assertEqual(cm.exception.status_code, 403)

    async def test_set_ends_old_one_saves_and_emails(self):
        send = AsyncMock(return_value=True)
        with patch("backend.server._is_admin_user", return_value=True), \
                patch("backend.server._email_sending_configured", return_value=True), \
                patch("backend.server._send_account_email", new=send):
            out = await server.admin_set_beat_of_week(
                BeatOfWeekRequest(user_id="u1", youtube_url=f"https://youtu.be/{VID}", title="Midnight"),
                current_user=self.admin,
            )
        self.assertEqual(out["email_status"], "sent")
        self.col.update_many.assert_awaited()
        saved = self.col.insert_one.await_args.args[0]
        self.assertEqual(saved["video_id"], VID)
        self.assertEqual(saved["username"], "Lil Ghost")
        self.assertIsNone(saved["ended_at"])
        to, subject, text, html = send.await_args.args
        self.assertEqual(to, self.email)
        self.assertIn("Midnight", subject)
        self.assertIn("<html", html)
        self.assertIn("/api/email/unsubscribe?token=", send.await_args.kwargs["unsubscribe_url"])
        self.assertIn("/unsubscribe?token=", html)

    async def test_no_congrats_email_without_a_yes_to_emails(self):
        send = AsyncMock(return_value=True)
        for choice in (None, False):
            self.opt_in = choice
            with patch("backend.server._is_admin_user", return_value=True), \
                    patch("backend.server._email_sending_configured", return_value=True), \
                    patch("backend.server._send_account_email", new=send):
                out = await server.admin_set_beat_of_week(
                    BeatOfWeekRequest(user_id="u1", youtube_url=f"https://youtu.be/{VID}"), current_user=self.admin
                )
            self.assertEqual(out["email_status"], "not_opted_in")
        send.assert_not_awaited()

    async def test_no_email_when_unchecked_or_missing(self):
        send = AsyncMock(return_value=True)
        with patch("backend.server._is_admin_user", return_value=True), \
                patch("backend.server._email_sending_configured", return_value=True), \
                patch("backend.server._send_account_email", new=send):
            out = await server.admin_set_beat_of_week(
                BeatOfWeekRequest(user_id="u1", youtube_url=f"youtu.be/{VID}", send_email=False), current_user=self.admin
            )
            self.assertEqual(out["email_status"], "skipped")
            self.email = ""
            out = await server.admin_set_beat_of_week(
                BeatOfWeekRequest(user_id="u1", youtube_url=f"youtu.be/{VID}"), current_user=self.admin
            )
            self.assertEqual(out["email_status"], "no_email")
        send.assert_not_awaited()

    async def test_unknown_producer_is_404(self):
        with patch("backend.server._is_admin_user", return_value=True):
            with self.assertRaises(server.HTTPException) as cm:
                await server.admin_set_beat_of_week(BeatOfWeekRequest(user_id="nobody", youtube_url=f"youtu.be/{VID}"), current_user=self.admin)
        self.assertEqual(cm.exception.status_code, 404)
        self.col.insert_one.assert_not_awaited()

    async def test_public_view_uses_live_profile(self):
        self.col.find_one = AsyncMock(return_value={
            "id": "b1", "user_id": "u1", "username": "old name", "video_id": VID, "title": "Midnight", "note": "",
            "created_at": datetime(2026, 12, 4, tzinfo=timezone.utc), "ended_at": None,
        })
        out = await server.get_beat_of_week()
        feature = out["beat_of_week"]
        self.assertEqual(feature["username"], "Lil Ghost")
        self.assertEqual(feature["embed_url"], f"https://www.youtube-nocookie.com/embed/{VID}")
        self.assertEqual(feature["user_id"], "u1")

    async def test_public_view_hides_deleted_producer(self):
        self.col.find_one = AsyncMock(return_value={"id": "b1", "user_id": "gone", "video_id": VID, "ended_at": None})
        out = await server.get_beat_of_week()
        self.assertIsNone(out["beat_of_week"])


if __name__ == "__main__":
    unittest.main()
