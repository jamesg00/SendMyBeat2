"""A YouTube connection without upload permission is refused early, not after the render."""
import asyncio
import os
import sys
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

os.environ.setdefault('MONGO_URL', 'mongodb://mock-mongo:27017/testdb')
os.environ.setdefault('JWT_SECRET_KEY', 'test-secret-key')
os.environ.setdefault('JWT_ALGORITHM', 'HS256')
os.environ.setdefault('JWT_EXPIRATION_MINUTES', '60')
os.environ.setdefault('STRIPE_SECRET_KEY', 'sk_test_mock')
os.environ.setdefault('STRIPE_PRICE_ID', 'price_mock')

backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

with patch('motor.motor_asyncio.AsyncIOMotorClient'):
    import server

from fastapi import HTTPException

UPLOAD = server.YOUTUBE_UPLOAD_SCOPE
NO_UPLOAD = ["openid", "https://www.googleapis.com/auth/userinfo.email", "https://www.googleapis.com/auth/userinfo.profile"]


def test_scope_missing_only_when_known():
    assert server._youtube_upload_scope_missing(NO_UPLOAD) is True
    assert server._youtube_upload_scope_missing(NO_UPLOAD + [UPLOAD]) is False
    assert server._youtube_upload_scope_missing(" ".join(NO_UPLOAD)) is True
    # Older connections have no saved scopes and keep working.
    assert server._youtube_upload_scope_missing(None) is False


def test_scope_error_detection():
    msg = '<HttpError 403 when requesting None returned "Request had insufficient authentication scopes.". Details: "[{\'reason\': \'insufficientPermissions\'}]">'
    assert server._is_youtube_scope_error(msg)
    assert not server._is_youtube_scope_error("YouTube upload exceeded 900 seconds.")


def test_job_payload_refused_without_upload_scope():
    fake_db = MagicMock()
    fake_db.youtube_connections.find_one = AsyncMock(return_value={"scopes": NO_UPLOAD})
    with patch.object(server, "db", fake_db):
        with pytest.raises(HTTPException) as exc:
            asyncio.run(server._build_youtube_upload_job_payload(
                current_user={"id": "u1"}, title="t", description_id="", tags_id=None,
                privacy_status="public", audio_file_id="a", image_file_id="i",
                description_override=None, aspect_ratio="16:9", image_scale=1.0,
                image_scale_x=None, image_scale_y=None, image_pos_x=0.0, image_pos_y=0.0,
                image_rotation=0.0, background_color="black", remove_watermark=False,
            ))
    assert exc.value.status_code == 400
    assert exc.value.detail == server.YOUTUBE_UPLOAD_SCOPE_MISSING_MESSAGE


def test_failed_job_gets_reconnect_message():
    updates = {}

    async def fake_update(job_id, **kwargs):
        updates.update(kwargs)

    err = Exception('<HttpError 403 returned "Request had insufficient authentication scopes.">')
    with patch.object(server, "_execute_youtube_upload_job", AsyncMock(side_effect=err)), \
         patch.object(server, "_get_background_job", AsyncMock(return_value={"stage": "youtube_upload"})), \
         patch.object(server, "_release_free_upload_for_job", AsyncMock()), \
         patch.object(server, "_update_upload_job", side_effect=fake_update):
        asyncio.run(server._process_youtube_upload_job({"id": "j1", "user_id": "u1"}))
    assert updates["status"] == "failed"
    assert updates["error"] == server.YOUTUBE_UPLOAD_SCOPE_MISSING_MESSAGE
    assert updates["extra_updates"]["error_code"] == "YOUTUBE_PERMISSION_MISSING"
