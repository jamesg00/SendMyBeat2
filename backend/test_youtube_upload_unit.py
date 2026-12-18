import os
import sys
import tempfile
import unittest
import itertools
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import HTTPException

os.environ["MONGO_URL"] = "mongodb://localhost:27017"
os.environ["JWT_SECRET_KEY"] = "test_secret"
os.environ["JWT_ALGORITHM"] = "HS256"
os.environ["JWT_EXPIRATION_MINUTES"] = "60"
os.environ["STRIPE_SECRET_KEY"] = "sk_test_123"
os.environ["GOOGLE_CLIENT_ID"] = "test_client_id"
os.environ["GOOGLE_CLIENT_SECRET"] = "test_client_secret"
os.environ["DB_NAME"] = "test_db"
os.environ["HOSTING_COST_USD"] = "3.50"

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend import server


class TestYouTubeUpload(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.mock_db = MagicMock()
        server.db = self.mock_db
        server.background_job_service.db = self.mock_db
        self.mock_db.upload_jobs.find_one = AsyncMock(return_value={"id": "job_lookup", "stage": "youtube_upload"})
        self.mock_db.upload_jobs.update_one = AsyncMock()
        self.user_id = "test_user_id"
        self.current_user = {"id": self.user_id, "username": "test_user"}
        self.free_status = {
            "is_subscribed": False,
            "upload_credits_remaining": 1,
            "plan": "free",
            "resets_at": "2026-05-02T00:00:00Z",
        }

        self.mock_db.youtube_connections.find_one = AsyncMock(return_value={"user_id": self.user_id})
        self.mock_db.descriptions.find_one = AsyncMock(return_value={"id": "desc_1", "content": "Test Description"})
        self.mock_db.tag_generations.find_one = AsyncMock(return_value={"id": "tags_1", "tags": ["beat", "instrumental"]})
        self.mock_db.uploads.find_one = AsyncMock(
            side_effect=[
                {"id": "audio_1", "user_id": self.user_id, "file_type": "audio", "file_path": "audio.mp3"},
                {"id": "image_1", "user_id": self.user_id, "file_type": "image", "file_path": "image.jpg"},
            ]
        )

    async def test_upload_to_youtube_queues_job(self):
        queued_job = {
            "id": "job_123",
            "type": "youtube_upload",
            "user_id": self.user_id,
            "status": "queued",
            "progress": 0,
            "message": "Queued YouTube upload job.",
            "result": None,
            "error": None,
            "created_at": "2026-05-01T12:00:00+00:00",
            "updated_at": "2026-05-01T12:00:00+00:00",
        }

        with patch("backend.server._find_active_youtube_upload_job", new_callable=AsyncMock, return_value=None), \
             patch("backend.server.get_user_subscription_status", new_callable=AsyncMock) as mock_status, \
             patch("backend.server.ensure_has_upload_credit", new_callable=AsyncMock) as mock_credit, \
             patch("backend.server._create_youtube_upload_job", new_callable=AsyncMock) as mock_create_job:
            mock_status.return_value = self.free_status
            mock_credit.return_value = None
            mock_create_job.return_value = queued_job

            result = await server.upload_to_youtube(
                title="Queued Upload",
                description_id="desc_1",
                tags_id="tags_1",
                privacy_status="private",
                audio_file_id="audio_1",
                image_file_id="image_1",
                description_override=None,
                aspect_ratio="16:9",
                image_scale=1.0,
                image_scale_x=None,
                image_scale_y=None,
                image_pos_x=0.0,
                image_pos_y=0.0,
                image_rotation=0.0,
                background_color="black",
                remove_watermark=False,
                current_user=self.current_user,
            )

        self.assertTrue(result["success"])
        self.assertTrue(result["queued"])
        self.assertEqual(result["job"]["id"], "job_123")
        mock_credit.assert_called_once_with(self.user_id)
        mock_create_job.assert_called_once()

    async def test_upload_to_youtube_queues_job_with_description_override(self):
        queued_job = {
            "id": "job_override",
            "type": "youtube_upload",
            "user_id": self.user_id,
            "status": "queued",
            "progress": 0,
            "message": "Queued YouTube upload job.",
            "result": None,
            "error": None,
            "created_at": "2026-05-01T12:00:00+00:00",
            "updated_at": "2026-05-01T12:00:00+00:00",
        }

        with patch("backend.server._find_active_youtube_upload_job", new_callable=AsyncMock, return_value=None), \
             patch("backend.server.get_user_subscription_status", new_callable=AsyncMock) as mock_status, \
             patch("backend.server.ensure_has_upload_credit", new_callable=AsyncMock) as mock_credit, \
             patch("backend.server._create_youtube_upload_job", new_callable=AsyncMock) as mock_create_job:
            mock_status.return_value = self.free_status
            mock_credit.return_value = None
            mock_create_job.return_value = queued_job

            result = await server.upload_to_youtube(
                title="Queued Upload",
                description_id="",
                tags_id="tags_1",
                privacy_status="private",
                audio_file_id="audio_1",
                image_file_id="image_1",
                description_override="Manual override description",
                aspect_ratio="16:9",
                image_scale=1.0,
                image_scale_x=None,
                image_scale_y=None,
                image_pos_x=0.0,
                image_pos_y=0.0,
                image_rotation=0.0,
                background_color="black",
                remove_watermark=False,
                current_user=self.current_user,
            )

        self.assertTrue(result["success"])
        self.assertTrue(result["queued"])
        self.assertEqual(result["job"]["id"], "job_override")
        queued_payload = mock_create_job.await_args.kwargs["payload"]
        self.assertEqual(queued_payload["description"], "Manual override description")
        self.assertEqual(queued_payload["description_id"], "")

    async def test_upload_to_youtube_no_credits(self):
        with patch("backend.server._find_active_youtube_upload_job", new_callable=AsyncMock, return_value=None), \
             patch("backend.server.get_user_subscription_status", new_callable=AsyncMock) as mock_status, \
             patch("backend.server.ensure_has_upload_credit", new_callable=AsyncMock) as mock_credit:
            mock_status.return_value = self.free_status
            mock_credit.side_effect = HTTPException(
                status_code=402,
                detail={
                    "message": "Daily upload limit reached. Upgrade your plan for more uploads.",
                    "resets_at": self.free_status["resets_at"],
                },
            )

            with self.assertRaises(HTTPException) as cm:
                await server.upload_to_youtube(
                    title="No Credits",
                    description_id="desc_1",
                    tags_id=None,
                    privacy_status="public",
                    audio_file_id="audio_1",
                    image_file_id="image_1",
                    description_override=None,
                    aspect_ratio="16:9",
                    image_scale=1.0,
                    image_scale_x=None,
                    image_scale_y=None,
                    image_pos_x=0.0,
                    image_pos_y=0.0,
                    image_rotation=0.0,
                    background_color="black",
                    remove_watermark=False,
                    current_user=self.current_user,
                )

        self.assertEqual(cm.exception.status_code, 402)
        self.assertIn("Daily upload limit reached", str(cm.exception.detail))

    async def test_upload_to_youtube_rate_limit_bubbles_cleanly(self):
        with patch("backend.server._find_active_youtube_upload_job", new_callable=AsyncMock, return_value=None), \
             patch("backend.server._enforce_action_rate_limit") as mock_rate_limit:
            mock_rate_limit.side_effect = HTTPException(
                status_code=429,
                detail="Too many YouTube upload requests. Please wait a bit before starting another one.",
            )

            with self.assertRaises(HTTPException) as cm:
                await server.upload_to_youtube(
                    title="Rate Limited",
                    description_id="desc_1",
                    tags_id=None,
                    privacy_status="public",
                    audio_file_id="audio_1",
                    image_file_id="image_1",
                    description_override=None,
                    aspect_ratio="16:9",
                    image_scale=1.0,
                    image_scale_x=None,
                    image_scale_y=None,
                    image_pos_x=0.0,
                    image_pos_y=0.0,
                    image_rotation=0.0,
                    background_color="black",
                    remove_watermark=False,
                    current_user=self.current_user,
                )

        self.assertEqual(cm.exception.status_code, 429)
        self.assertEqual(
            cm.exception.detail,
            "Too many YouTube upload requests. Please wait a bit before starting another one.",
        )

    async def test_upload_to_youtube_reuses_existing_active_job(self):
        existing_job = {
            "id": "job_existing",
            "type": "youtube_upload",
            "user_id": self.user_id,
            "status": "processing",
            "progress": 40,
            "message": "Rendering video...",
            "result": None,
            "error": None,
            "created_at": "2026-05-01T12:00:00+00:00",
            "updated_at": "2026-05-01T12:01:00+00:00",
        }

        with patch("backend.server._find_active_youtube_upload_job", new_callable=AsyncMock) as mock_active_job, \
             patch("backend.server._create_youtube_upload_job", new_callable=AsyncMock) as mock_create_job:
            mock_active_job.return_value = existing_job

            result = await server.upload_to_youtube(
                title="Queued Upload",
                description_id="desc_1",
                tags_id="tags_1",
                privacy_status="private",
                audio_file_id="audio_1",
                image_file_id="image_1",
                description_override=None,
                aspect_ratio="16:9",
                image_scale=1.0,
                image_scale_x=None,
                image_scale_y=None,
                image_pos_x=0.0,
                image_pos_y=0.0,
                image_rotation=0.0,
                background_color="black",
                remove_watermark=False,
                current_user=self.current_user,
            )

        self.assertTrue(result["success"])
        self.assertTrue(result["queued"])
        self.assertEqual(result["job"]["id"], "job_existing")
        self.assertIn("already running", result["message"].lower())
        mock_create_job.assert_not_called()

    async def test_upload_to_youtube_requires_paid_watermark_removal(self):
        with patch("backend.server._find_active_youtube_upload_job", new_callable=AsyncMock, return_value=None), \
             patch("backend.server.get_user_subscription_status", new_callable=AsyncMock) as mock_status:
            mock_status.return_value = self.free_status

            with self.assertRaises(HTTPException) as cm:
                await server.upload_to_youtube(
                    title="No Watermark",
                    description_id="desc_1",
                    tags_id=None,
                    privacy_status="public",
                    audio_file_id="audio_1",
                    image_file_id="image_1",
                    description_override=None,
                    aspect_ratio="16:9",
                    image_scale=1.0,
                    image_scale_x=None,
                    image_scale_y=None,
                    image_pos_x=0.0,
                    image_pos_y=0.0,
                    image_rotation=0.0,
                    background_color="black",
                    remove_watermark=True,
                    current_user=self.current_user,
                )

        self.assertEqual(cm.exception.status_code, 402)
        self.assertEqual(cm.exception.detail.get("feature"), "remove_watermark")

    async def test_process_youtube_upload_job_success(self):
        job = {
            "id": "job_success",
            "user_id": self.user_id,
            "payload": {
                "title": "My Beat",
                "audio_file_id": "audio_1",
                "image_file_id": "image_1",
                "description": "Test Description",
                "privacy_status": "public",
                "tags": ["beat"],
            },
        }
        update_job = AsyncMock()

        with tempfile.TemporaryDirectory() as temp_dir, \
             patch("backend.server._update_upload_job", update_job), \
             patch("backend.server._assert_job_not_cancel_requested", new_callable=AsyncMock), \
             patch("backend.server.ensure_has_upload_credit", new_callable=AsyncMock), \
             patch("backend.server.consume_upload_credit", new_callable=AsyncMock) as mock_consume_upload_credit, \
             patch("backend.server.refresh_youtube_token", new_callable=AsyncMock) as mock_refresh_token, \
             patch("backend.server._render_youtube_video", new_callable=AsyncMock) as mock_render, \
             patch("backend.server.MediaFileUpload") as mock_media_upload, \
             patch("backend.server.build") as mock_build:
            mock_refresh_token.return_value = MagicMock()
            rendered_path = Path(temp_dir) / "rendered.mp4"
            rendered_path.write_bytes(b"video")
            mock_render.return_value = rendered_path

            progress_status = MagicMock()
            progress_status.progress.return_value = 0.5
            request = MagicMock()
            request.next_chunk.side_effect = [
                (progress_status, None),
                (None, {"id": "yt_video_123"}),
            ]
            youtube = MagicMock()
            youtube.videos().insert.return_value = request
            mock_build.return_value = youtube

            await server._process_youtube_upload_job(job)

        self.assertGreaterEqual(update_job.await_count, 2)
        final_kwargs = update_job.await_args_list[-1].kwargs
        self.assertEqual(final_kwargs["status"], "succeeded")
        self.assertEqual(final_kwargs["result"]["video_id"], "yt_video_123")
        self.assertIn("youtube.com/watch?v=yt_video_123", final_kwargs["result"]["video_url"])
        mock_consume_upload_credit.assert_awaited_once_with(self.user_id)

    async def _run_upload_job(self, payload, *, thumbnail_error=None):
        """Run one upload job with YouTube mocked; returns (final job update kwargs, the YouTube mock)."""
        job = {"id": "job_extras", "user_id": self.user_id, "payload": {
            "title": "My Beat", "audio_file_id": "audio_1", "image_file_id": "image_1",
            "description": "d", "privacy_status": "public", "tags": ["beat"], **payload,
        }}
        self.mock_db.uploads.find_one = AsyncMock(side_effect=[
            {"id": "audio_1", "user_id": self.user_id, "file_type": "audio", "file_path": "audio.mp3"},
            {"id": "image_1", "user_id": self.user_id, "file_type": "image", "file_path": "image.jpg"},
            {"id": "thumb_1", "user_id": self.user_id, "file_type": "image", "file_path": "thumb.jpg"},
        ])
        self.mock_db.youtube_connections.update_one = AsyncMock()
        update_job = AsyncMock()
        with tempfile.TemporaryDirectory() as temp_dir, \
             patch("backend.server._update_upload_job", update_job), \
             patch("backend.server._assert_job_not_cancel_requested", new_callable=AsyncMock), \
             patch("backend.server.ensure_has_upload_credit", new_callable=AsyncMock), \
             patch("backend.server.consume_upload_credit", new_callable=AsyncMock), \
             patch("backend.server._record_upload_outcome", new_callable=AsyncMock), \
             patch("backend.server.refresh_youtube_token", new_callable=AsyncMock, return_value=MagicMock()), \
             patch("backend.server._render_youtube_video", new_callable=AsyncMock) as mock_render, \
             patch("backend.server.MediaFileUpload"), \
             patch("backend.server.media_storage") as storage, \
             patch("backend.server.publish_extras_service.prepare_thumbnail", return_value=b"jpeg"), \
             patch("backend.server.build") as mock_build:
            rendered_path = Path(temp_dir) / "rendered.mp4"
            rendered_path.write_bytes(b"video")
            mock_render.return_value = rendered_path
            storage.exists.return_value = True
            storage.read_bytes.return_value = b"image"
            request = MagicMock()
            request.next_chunk.side_effect = [(None, {"id": "yt_video_123"})]
            youtube = MagicMock()
            youtube.videos().insert.return_value = request
            if thumbnail_error:
                youtube.thumbnails().set.return_value.execute.side_effect = thumbnail_error
            mock_build.return_value = youtube
            await server._process_youtube_upload_job(job)
        return update_job.await_args_list[-1].kwargs, youtube

    async def test_scheduled_upload_is_private_until_publish_at(self):
        final, youtube = await self._run_upload_job({"privacy_status": "public", "publish_at": "2026-12-01T18:00:00Z"})
        body = youtube.videos().insert.call_args.kwargs["body"]
        self.assertEqual(body["status"], {"privacyStatus": "private", "publishAt": "2026-12-01T18:00:00Z"})
        self.assertEqual(final["status"], "succeeded")
        self.assertEqual(final["result"]["scheduled_for"], "2026-12-01T18:00:00Z")

    async def test_failed_thumbnail_still_marks_upload_succeeded_with_warning(self):
        error = Exception("forbidden")
        error.resp = MagicMock(status=403)
        final, youtube = await self._run_upload_job({"thumbnail_file_id": "thumb_1"}, thumbnail_error=error)
        self.assertEqual(final["status"], "succeeded")
        self.assertEqual(final["result"]["video_id"], "yt_video_123")
        self.assertFalse(final["result"]["thumbnail_set"])
        self.assertTrue(any("custom thumbnails" in w for w in final["result"]["warnings"]))
        self.mock_db.youtube_connections.update_one.assert_awaited_once_with(
            {"user_id": self.user_id}, {"$set": {"custom_thumbnails_allowed": False}}
        )

    async def test_process_youtube_upload_job_failure_marks_job_failed(self):
        job = {
            "id": "job_fail",
            "user_id": self.user_id,
            "payload": {
                "title": "Broken Beat",
                "audio_file_id": "audio_1",
                "image_file_id": "image_1",
                "description": "Broken description",
                "privacy_status": "public",
                "tags": [],
            },
        }
        update_job = AsyncMock()

        with patch("backend.server._update_upload_job", update_job), \
             patch("backend.server._assert_job_not_cancel_requested", new_callable=AsyncMock), \
             patch("backend.server.ensure_has_upload_credit", new_callable=AsyncMock), \
             patch("backend.server.consume_upload_credit", new_callable=AsyncMock) as mock_consume_upload_credit, \
             patch("backend.server.refresh_youtube_token", new_callable=AsyncMock) as mock_refresh_token:
            mock_refresh_token.side_effect = HTTPException(status_code=400, detail="YouTube account not connected")
            await server._process_youtube_upload_job(job)

        final_kwargs = update_job.await_args_list[-1].kwargs
        self.assertEqual(final_kwargs["status"], "failed")
        self.assertIn("YouTube account not connected", final_kwargs["error"])
        mock_consume_upload_credit.assert_not_awaited()

    async def test_process_youtube_upload_job_cancel_requested_skips_upload(self):
        job = {
            "id": "job_cancelled",
            "user_id": self.user_id,
            "payload": {
                "title": "Cancelled Beat",
                "audio_file_id": "audio_1",
                "image_file_id": "image_1",
                "description": "Cancelled description",
                "privacy_status": "public",
                "tags": [],
            },
        }
        update_job = AsyncMock()

        with patch("backend.server._update_upload_job", update_job), \
             patch("backend.server._assert_job_not_cancel_requested", new_callable=AsyncMock) as mock_assert_cancel, \
             patch("backend.server.ensure_has_upload_credit", new_callable=AsyncMock), \
             patch("backend.server.refresh_youtube_token", new_callable=AsyncMock) as mock_refresh_token, \
             patch("backend.server._render_youtube_video", new_callable=AsyncMock) as mock_render, \
             patch("backend.server.build") as mock_build:
            mock_refresh_token.return_value = MagicMock()
            mock_render.return_value = Path(tempfile.gettempdir()) / "cancelled.mp4"
            mock_assert_cancel.side_effect = [None, None, server.JobCancelledError("Job was cancelled during stage 'ffmpeg_render'.")]

            await server._process_youtube_upload_job(job)

        final_kwargs = update_job.await_args_list[-1].kwargs
        self.assertEqual(final_kwargs["status"], "cancelled")
        mock_build.assert_not_called()

    def test_build_render_filter_skips_rotate_for_zero_rotation(self):
        payload = {
            "target_w": 1280,
            "target_h": 720,
            "image_scale_x": 1.0,
            "image_scale_y": 1.0,
            "image_pos_x": 0.0,
            "image_pos_y": 0.0,
            "image_rotation": 0.0,
            "background_color": "black",
            "remove_watermark": False,
            "source_image_w": 1280,
            "source_image_h": 720,
        }

        filter_chain = server._build_render_filter(payload)

        self.assertNotIn("rotate=", filter_chain)
        self.assertIn("force_original_aspect_ratio=decrease", filter_chain)
        self.assertNotIn("gblur", filter_chain)

    def test_build_render_filter_free_transform_flips_and_frame_position(self):
        payload = {
            "target_w": 1280,
            "target_h": 720,
            "image_scale_x": 1.6,
            "image_scale_y": 0.7,
            "image_pos_x": 0.5,
            "image_pos_y": -0.25,
            "image_rotation": 12.0,
            "image_flip_h": True,
            "image_flip_v": False,
            "image_pos_mode": "frame",
            "background_color": "black",
            "remove_watermark": True,
        }
        chain = server._build_render_filter(payload)
        # Stretch each axis on its own, flip, then rotate (the editor's order).
        self.assertIn("iw*1.6000", chain)
        self.assertIn("ih*0.7000", chain)
        self.assertIn("hflip", chain)
        self.assertNotIn("vflip", chain)
        self.assertLess(chain.index("hflip"), chain.index("rotate="))
        # Position is measured in half-frames, not in the artwork's own size.
        self.assertIn("(0.5000*W*0.5)", chain)
        self.assertIn("(-0.2500*H*0.5)", chain)

    def test_watermark_is_the_old_top_left_box_with_scrolling_text(self):
        payload = {
            "target_w": 1920,
            "target_h": 1080,
            "image_scale_x": 1.0,
            "image_scale_y": 1.0,
            "image_pos_x": 0.0,
            "image_pos_y": 0.0,
            "image_rotation": 0.0,
            "background_color": "black",
            "remove_watermark": False,
            "mux_fps": 15,
        }
        chain = server._build_render_filter(payload)
        self.assertIn("Upload your beats online", chain)
        self.assertIn("color=c=black@0.6", chain)
        self.assertIn("mod(t*", chain)
        self.assertIn("[wmbox]overlay=x=18:y=18", chain)
        self.assertTrue(chain.endswith("[vout]"))

    def test_watermark_scroll_raises_still_fps_only_when_watermarked(self):
        payload = {"render_fps": 2, "remove_watermark": False}
        self.assertTrue(server._apply_watermark_scroll_fps(payload))
        self.assertEqual(server._resolve_ffmpeg_mux_fps(payload), server.YOUTUBE_WATERMARK_SCROLL_FPS)
        self.assertGreaterEqual(server.YOUTUBE_WATERMARK_SCROLL_FPS, 30)
        # Already at Medium fps: no further bump (browser bake may still use 60 for scroll).
        at_thirty = {"render_fps": 30, "mux_fps": 30, "remove_watermark": False}
        self.assertFalse(server._apply_watermark_scroll_fps(at_thirty))
        self.assertEqual(at_thirty["mux_fps"], 30)
        clean = {"render_fps": 2, "remove_watermark": True}
        self.assertFalse(server._apply_watermark_scroll_fps(clean))
        self.assertNotIn("mux_fps", clean)

    def test_render_settings_accept_free_transform_ranges(self):
        settings = server._normalize_upload_render_settings(
            aspect_ratio="16:9", image_scale=1.0, image_scale_x=3.5, image_scale_y=0.2,
            image_pos_x=1.4, image_pos_y=-1.8, image_rotation=-45.0, background_color="black",
            image_flip_v=True, image_pos_mode="frame",
        )
        self.assertEqual((settings["image_scale_x"], settings["image_scale_y"]), (3.5, 0.2))
        self.assertTrue(settings["image_flip_v"])
        self.assertEqual(settings["image_pos_mode"], "frame")
        # The older position meaning still stops at 1.
        with self.assertRaises(server.HTTPException):
            server._normalize_upload_render_settings(
                aspect_ratio="16:9", image_scale=1.0, image_scale_x=1.0, image_scale_y=1.0,
                image_pos_x=1.4, image_pos_y=0.0, image_rotation=0.0, background_color="black",
            )

    def test_render_settings_treat_scene_background_as_black(self):
        for value in ("scene:moonlit-span", "  SCENE:Neon-Grid "):
            settings = server._normalize_upload_render_settings(
                aspect_ratio="16:9", image_scale=1.0, image_scale_x=1.0, image_scale_y=1.0,
                image_pos_x=0.0, image_pos_y=0.0, image_rotation=0.0, background_color=value,
            )
            self.assertEqual(settings["background_color"], "black")
            self.assertEqual(settings["background_mode"], "black")

    def test_sniff_visual_format_accepts_gif(self):
        self.assertEqual(server._sniff_visual_format(b"GIF87a" + b"\x00" * 16), ".gif")
        self.assertEqual(server._sniff_visual_format(b"GIF89a" + b"\x00" * 16), ".gif")

    def test_visual_kind_treats_gif_as_looping_video(self):
        upload_doc = {
            "media_kind": "image",
            "content_type": "image/gif",
            "file_path": "uploads/test-animation.gif",
        }

        self.assertEqual(server._visual_kind_from_upload(upload_doc), "video")

    def test_store_uploaded_image_bytes_preserves_gif_extension(self):
        stored = server._store_uploaded_image_bytes(
            current_user_id="user_1",
            image_bytes=b"GIF89a" + b"\x00" * 64,
            file_ext=".gif",
            detected_ext=".gif",
            content_type="image/gif",
            original_filename="loop.gif",
        )
        self.assertTrue(stored["upload_doc"]["storage_key"].endswith(".gif"))
        self.assertEqual(stored["upload_doc"]["media_kind"], "video")

    def test_build_render_filter_avoids_gblur_when_blurred_without_preblur(self):
        payload = {
            "target_w": 1280,
            "target_h": 720,
            "image_scale_x": 1.0,
            "image_scale_y": 1.0,
            "image_pos_x": 0.0,
            "image_pos_y": 0.0,
            "image_rotation": 0.0,
            "background_color": "black",
            "remove_watermark": True,
            "source_image_w": 1000,
            "source_image_h": 1000,
            "background_mode": "blurred",
        }

        filter_chain = server._build_render_filter(payload)

        self.assertNotIn("gblur", filter_chain)
        self.assertIn("color=c=black:s=1280x720", filter_chain)
        self.assertIn("force_original_aspect_ratio=decrease", filter_chain)

    def test_build_render_filter_uses_flat_background_for_black_or_white_modes(self):
        payload = {
            "target_w": 1280,
            "target_h": 720,
            "image_scale_x": 1.0,
            "image_scale_y": 1.0,
            "image_pos_x": 0.0,
            "image_pos_y": 0.0,
            "image_rotation": 0.0,
            "background_color": "black",
            "background_mode": "black",
            "remove_watermark": True,
            "source_image_w": 1000,
            "source_image_h": 1000,
        }

        filter_chain = server._build_render_filter(payload)

        self.assertNotIn("gblur", filter_chain)
        self.assertIn("color=c=black:s=1280x720", filter_chain)
        self.assertIn("force_original_aspect_ratio=decrease", filter_chain)

    def test_normalize_render_fps_allowed_values(self):
        self.assertEqual(server._normalize_render_fps(2), 2)
        self.assertEqual(server._normalize_render_fps(30), 30)
        self.assertEqual(server._normalize_render_fps(60), 60)
        self.assertEqual(server._normalize_render_fps("30"), 30)
        self.assertEqual(server._normalize_render_fps(24), 30)
        self.assertEqual(server._normalize_render_fps(15), 30)
        self.assertEqual(server._normalize_render_fps(None), server.YOUTUBE_RENDER_FPS_DEFAULT)
        with self.assertRaises(HTTPException):
            server._normalize_render_fps(99)

    def test_coerce_render_fps_default_rejects_invalid_env_values(self):
        self.assertEqual(server._coerce_render_fps_default(2), 2)
        self.assertEqual(server._coerce_render_fps_default("24"), 30)
        self.assertEqual(server._coerce_render_fps_default("invalid"), 2)

    def test_resolve_gif_mux_fps_caps_high_user_fps(self):
        self.assertEqual(server._resolve_gif_mux_fps(2), 2)
        self.assertEqual(server._resolve_gif_mux_fps(30), min(30, server.GIF_TRANSCODE_MAX_FPS))
        self.assertEqual(server._resolve_gif_mux_fps(60), min(60, server.GIF_TRANSCODE_MAX_FPS))

    def test_gif_cache_signature_includes_cache_version(self):
        sig = server._gif_cache_signature(source_sha256="abc", cache_fps=15, max_height=720)
        self.assertTrue(sig.startswith(f"v{server.GIF_CACHE_VERSION}:"))

    def test_youtube_render_timeout_has_sensible_floor(self):
        short = server._youtube_render_timeout_seconds(30, 2)
        long_track = server._youtube_render_timeout_seconds(180, 15)
        self.assertGreaterEqual(short, 120)
        self.assertGreaterEqual(long_track, short)

    def test_resolve_ffmpeg_mux_fps_uses_internal_mux_fps(self):
        self.assertEqual(
            server._resolve_ffmpeg_mux_fps({"render_fps": 60, "mux_fps": 2}),
            2,
        )

    def test_apply_render_mux_fps_caps_static_still_at_two(self):
        payload = {"render_fps": 60}
        capped = server._apply_render_mux_fps(
            payload,
            user_render_fps=60,
            static_still=True,
            is_gif_visual=False,
            gif_mux_fps=None,
        )
        self.assertTrue(capped)
        self.assertEqual(payload["mux_fps"], server.STATIC_STILL_ENCODE_FPS)
        self.assertEqual(server._resolve_ffmpeg_mux_fps(payload), 2)

    def test_apply_render_mux_fps_keeps_visualizer_static_at_requested_fps(self):
        payload = {"render_fps": 60, "visualizer": {"enabled": True}}
        capped = server._apply_render_mux_fps(
            payload,
            user_render_fps=60,
            static_still=False,
            is_gif_visual=False,
            gif_mux_fps=None,
        )
        self.assertFalse(capped)
        self.assertNotIn("mux_fps", payload)
        self.assertEqual(server._resolve_ffmpeg_mux_fps(payload), 60)

    def test_apply_render_mux_fps_leaves_explicit_two_fps_static_unchanged(self):
        payload = {"render_fps": 2}
        capped = server._apply_render_mux_fps(
            payload,
            user_render_fps=2,
            static_still=True,
            is_gif_visual=False,
            gif_mux_fps=None,
        )
        self.assertFalse(capped)
        self.assertNotIn("mux_fps", payload)
        self.assertEqual(server._resolve_ffmpeg_mux_fps(payload), 2)

    def test_apply_render_mux_fps_sets_gif_mux_fps(self):
        payload = {"render_fps": 60}
        capped = server._apply_render_mux_fps(
            payload,
            user_render_fps=60,
            static_still=False,
            is_gif_visual=True,
            gif_mux_fps=15,
        )
        self.assertFalse(capped)
        self.assertEqual(payload["mux_fps"], 15)

    def test_run_ffmpeg_command_with_progress_parses_out_time(self):
        with patch("server.subprocess.Popen") as popen_mock:
            proc = MagicMock()
            proc.stdout.readline.side_effect = itertools.chain(
                [
                    "out_time_us=2500000\n",
                    "progress=continue\n",
                    "out_time_us=5000000\n",
                    "progress=end\n",
                ],
                itertools.repeat(""),
            )
            proc.poll.side_effect = itertools.chain([None, None, None, None], itertools.repeat(0))
            proc.wait.return_value = 0
            proc.stderr.read.return_value = ""
            popen_mock.return_value = proc
            ratios: list[float] = []

            completed = server._run_ffmpeg_command_with_progress(
                ["ffmpeg", "-y", "-i", "in.mp4", "out.mp4"],
                duration_seconds=10.0,
                on_progress=ratios.append,
                timeout=30,
            )
            self.assertEqual(completed.returncode, 0)
            self.assertTrue(any(r >= 0.2 for r in ratios))
            self.assertTrue(any(r >= 0.99 for r in ratios))

    def test_build_render_filter_accepts_internal_mux_fps_for_gif(self):
        payload = {
            "target_w": 1280,
            "target_h": 720,
            "image_scale_x": 1.0,
            "image_scale_y": 1.0,
            "image_pos_x": 0.0,
            "image_pos_y": 0.0,
            "image_rotation": 0.0,
            "background_color": "black",
            "remove_watermark": True,
            "source_image_w": 1280,
            "source_image_h": 720,
            "render_fps": 30,
            "mux_fps": 15,
        }
        filter_chain = server._build_render_filter(payload)
        self.assertIn(":r=15[bg]", filter_chain)

    def test_build_render_filter_uses_payload_render_fps(self):
        payload = {
            "target_w": 1280,
            "target_h": 720,
            "image_scale_x": 1.0,
            "image_scale_y": 1.0,
            "image_pos_x": 0.0,
            "image_pos_y": 0.0,
            "image_rotation": 0.0,
            "background_color": "black",
            "remove_watermark": True,
            "source_image_w": 1280,
            "source_image_h": 720,
            "render_fps": 2,
        }
        filter_chain = server._build_render_filter(payload)
        self.assertIn(":r=2[bg]", filter_chain)

    def test_build_render_filter_ignores_backend_audio_visualizer_request(self):
        payload = {
            "target_w": 1280,
            "target_h": 720,
            "image_scale_x": 1.0,
            "image_scale_y": 1.0,
            "image_pos_x": 0.0,
            "image_pos_y": 0.0,
            "image_rotation": 0.0,
            "background_color": "black",
            "remove_watermark": True,
            "source_image_w": 1280,
            "source_image_h": 720,
            "render_fps": 60,
            "audio_input_index": 1,
            "visualizer": {
                "enabled": True,
                "mode": "circle",
                "spectrum_color": "54f28b",
                "opacity": 0.8,
            },
        }

        filter_chain = server._build_render_filter(payload)

        self.assertNotIn("showwaves", filter_chain)
        self.assertNotIn("[viz]", filter_chain)
        self.assertIn(":r=60[bg]", filter_chain)
        self.assertIn("[composite]null[vout]", filter_chain)

    def test_normalize_visualizer_payload_records_request_but_disables_backend_rendering(self):
        payload = server._normalize_visualizer_payload(
            True,
            {"mode": "monstercat", "spectrumColor": "#54f28b", "intensity": 1.25},
        )

        self.assertFalse(payload["enabled"])
        self.assertTrue(payload["requested"])
        self.assertEqual(payload["mode"], "monstercat")
        self.assertEqual(payload["spectrum_color"], "54f28b")

    def test_build_render_filter_does_not_keep_synthetic_visualizer_fps(self):
        payload = {
            "target_w": 1280,
            "target_h": 720,
            "image_scale_x": 1.0,
            "image_scale_y": 1.0,
            "image_pos_x": 0.0,
            "image_pos_y": 0.0,
            "image_rotation": 0.0,
            "background_color": "black",
            "remove_watermark": True,
            "source_image_w": 1280,
            "source_image_h": 720,
            "render_fps": 60,
            "audio_input_index": 1,
            "visualizer": {"enabled": True, "mode": "monstercat", "spectrum_color": "ffffff"},
        }

        filter_chain = server._build_render_filter(payload)

        self.assertIn(":r=60[bg]", filter_chain)
        self.assertNotIn("showwaves", filter_chain)
        self.assertNotIn("rate=60", filter_chain)

    def test_build_render_filter_skips_gblur_when_background_is_preblurred(self):
        payload = {
            "target_w": 1280,
            "target_h": 720,
            "image_scale_x": 1.0,
            "image_scale_y": 1.0,
            "image_pos_x": 0.0,
            "image_pos_y": 0.0,
            "image_rotation": 0.0,
            "background_color": "black",
            "remove_watermark": True,
            "source_image_w": 1000,
            "source_image_h": 1000,
            "blurred_background_input": True,
            "background_mode": "blurred",
        }

        filter_chain = server._build_render_filter(payload)

        self.assertNotIn("gblur", filter_chain)
        self.assertIn("[0:v]scale=1280:720,setsar=1[bg]", filter_chain)
        self.assertIn("[1:v]scale=1280:720:force_original_aspect_ratio=decrease", filter_chain)


if __name__ == "__main__":
    unittest.main()
