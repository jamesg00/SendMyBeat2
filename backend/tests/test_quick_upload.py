"""The dashboard's quick upload card on the credit path: empty description allowed, typed tags,
a still watermark for still images (so the render stays fast), and MP3 audio copied as-is."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
os.environ.setdefault("JWT_SECRET_KEY", "test_secret_key_123456")
os.environ.setdefault("JWT_ALGORITHM", "HS256")
os.environ.setdefault("JWT_EXPIRATION_MINUTES", "60")
os.environ.setdefault("STRIPE_SECRET_KEY", "sk_test_123")
os.environ.setdefault("GOOGLE_CLIENT_ID", "test_client_id")
os.environ.setdefault("GOOGLE_CLIENT_SECRET", "test_client_secret")
os.environ.setdefault("DB_NAME", "test_db")

sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import HTTPException  # noqa: E402

from backend import server  # noqa: E402
from backend.tests.test_free_uploader import _free_kwargs, _free_render_payload, _image, _mock_db  # noqa: E402

FFMPEG = shutil.which("ffmpeg") or ""
FFPROBE = shutil.which("ffprobe") or ""


def _quick_kwargs(**overrides):
    kwargs = _free_kwargs(free_uploader=False, tag_set=None, quick_upload=True, tags=["dark trap", "travis scott type beat"])
    kwargs.update(overrides)
    return kwargs


class TestQuickPayload(unittest.IsolatedAsyncioTestCase):
    async def _build(self, image_doc, plan="free", **overrides):
        ensure = AsyncMock()
        with patch.object(server, "db", _mock_db(image_doc)), \
             patch.object(server, "get_user_subscription_status", AsyncMock(return_value={"plan": plan})), \
             patch.object(server, "ensure_has_upload_credit", ensure):
            payload = await server._build_youtube_upload_job_payload(**_quick_kwargs(**overrides))
        return payload, ensure

    async def test_quick_upload_takes_a_credit_and_allows_an_empty_description(self):
        payload, ensure = await self._build(_image("cover.png"))
        ensure.assert_awaited_once_with("u1")
        self.assertTrue(payload["quick_upload"])
        self.assertNotIn("free_uploader", payload)
        self.assertEqual(payload["description"], "")
        self.assertEqual(payload["tags"], ["dark trap", "travis scott type beat"])

    async def test_quick_upload_uses_the_typed_description(self):
        payload, _ = await self._build(_image("cover.jpg"), description_override="Prod. me\nBPM 140")
        self.assertEqual(payload["description"], "Prod. me\nBPM 140")

    async def test_quick_upload_refuses_a_gif(self):
        # Quick upload is still pictures only; GIFs go through the moving upload.
        for doc in (_image("cover.gif"), _image("cover.png", original_filename="loop.gif") | {"content_type": "image/gif"}):
            with self.subTest(doc=doc["stored_filename"]):
                with self.assertRaises(HTTPException) as ctx:
                    await self._build(doc)
                self.assertEqual(ctx.exception.status_code, 400)
                self.assertIn("moving video upload", ctx.exception.detail)

    async def test_quick_upload_refuses_a_video_clip(self):
        with self.assertRaises(HTTPException) as ctx:
            await self._build(_image("clip.mp4", original_filename="cover.png"))
        self.assertEqual(ctx.exception.status_code, 400)

    async def test_quick_upload_takes_webp(self):
        payload, _ = await self._build(_image("cover.webp"))
        self.assertTrue(payload["quick_upload"])

    async def test_quick_upload_never_turns_into_a_free_upload(self):
        payload, ensure = await self._build(_image("cover.gif"), free_uploader=True)
        ensure.assert_not_awaited()  # free_uploader wins, and the quick flag is dropped
        self.assertTrue(payload["free_uploader"])
        self.assertNotIn("quick_upload", payload)


class TestQuickTagsWithRun(unittest.IsolatedAsyncioTestCase):
    """A tag run and typed tags together: typed tags go first, and the run is still recorded."""

    async def _build(self, run_tags, typed):
        db = _mock_db(_image("cover.png"))
        db.tag_generations.find_one = AsyncMock(return_value={"id": "run1", "user_id": "u1", "tags": run_tags})
        with patch.object(server, "db", db), \
             patch.object(server, "get_user_subscription_status", AsyncMock(return_value={"plan": "free"})), \
             patch.object(server, "ensure_has_upload_credit", AsyncMock()):
            return await server._build_youtube_upload_job_payload(**_quick_kwargs(tags_id="run1", tags=typed))

    async def test_typed_tags_come_before_the_run_and_repeats_are_dropped(self):
        payload = await self._build(["travis scott type beat", "dark trap", "hard beat"], ["my tag", "Dark Trap"])
        self.assertEqual(payload["tags_id"], "run1")
        self.assertEqual(payload["tags"], ["my tag", "Dark Trap", "travis scott type beat", "hard beat"])
        self.assertEqual(payload["typed_tags"], ["my tag", "Dark Trap"])

    async def test_typed_tags_are_kept_when_the_run_fills_the_limit(self):
        run = [f"run tag number {i:02d}" for i in range(40)]  # far more than fits
        payload = await self._build(run, ["keep me"])
        self.assertEqual(payload["tags"][0], "keep me")
        self.assertLessEqual(sum(len(t) + 2 for t in payload["tags"]), 450)

    async def test_run_alone_still_works(self):
        payload = await self._build(["dark trap", "hard beat"], None)
        self.assertEqual(payload["tags"], ["dark trap", "hard beat"])
        self.assertEqual(payload["typed_tags"], [])


class TestMergeTypedAndRunTags(unittest.TestCase):
    def test_merge_keeps_order_and_skips_repeats(self):
        self.assertEqual(
            server._merge_typed_and_run_tags(["A b", "c"], ["a  B", "d", None, ""]),
            ["A b", "c", "d"],
        )


class TestQuickWatermark(unittest.TestCase):
    def test_still_quick_upload_keeps_the_watermark_still(self):
        payload = _free_render_payload(free_uploader=False, quick_upload=True, watermark_still=True, mux_fps=2)
        self.assertFalse(server._watermark_scrolls(payload))
        self.assertFalse(server._apply_watermark_scroll_fps(payload))
        self.assertEqual(payload["mux_fps"], 2)
        self.assertNotIn("mod(t*", server._build_render_filter(payload))

    def test_quick_upload_without_still_flag_still_scrolls(self):
        # A GIF or visualizer from the quick card: the render never sets watermark_still.
        payload = _free_render_payload(free_uploader=False, quick_upload=True, mux_fps=15)
        self.assertTrue(server._watermark_scrolls(payload))
        self.assertTrue(server._apply_watermark_scroll_fps(payload))
        self.assertEqual(payload["mux_fps"], server.YOUTUBE_WATERMARK_SCROLL_FPS)


@unittest.skipUnless(FFMPEG and FFPROBE, "ffmpeg/ffprobe not installed")
class TestAudioCodecProbe(unittest.TestCase):
    def test_probe_reads_mp3_and_wav(self):
        with tempfile.TemporaryDirectory() as tmp:
            mp3 = Path(tmp) / "a.mp3"
            wav = Path(tmp) / "a.wav"
            for path, codec in ((mp3, ["-c:a", "libmp3lame"]), (wav, [])):
                subprocess.run([FFMPEG, "-nostdin", "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                                "sine=frequency=440:duration=1", *codec, str(path)], check=True)
            self.assertEqual(server._probe_audio_codec(mp3), "mp3")
            self.assertIn(server._probe_audio_codec(mp3), server.MP4_COPYABLE_AUDIO_CODECS)
            self.assertNotIn(server._probe_audio_codec(wav), server.MP4_COPYABLE_AUDIO_CODECS)
            self.assertEqual(server._probe_audio_codec(Path(tmp) / "missing.mp3"), "")


if __name__ == "__main__":
    unittest.main()
