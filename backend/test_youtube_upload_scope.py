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


# --- One permission per Google screen, so there are no tick boxes to untick ---

def test_sign_in_asks_for_no_youtube_permission():
    assert not [s for s in server.GOOGLE_SIGNIN_SCOPES if "youtube" in s]


def test_connect_link_asks_for_one_scope():
    assert server._youtube_connect_scope() == server.YOUTUBE_UPLOAD_SCOPE
    assert server._youtube_connect_scope(stats=True) == server.YOUTUBE_READONLY_SCOPE
    assert server._youtube_connect_scope(playlists=True) == server.YOUTUBE_PLAYLIST_SCOPE


def test_auth_url_has_a_single_scope_and_remembers_it():
    fake_db = MagicMock()
    fake_db.users.update_one = AsyncMock()
    with patch.object(server, "db", fake_db), patch.object(server, "GOOGLE_CLIENT_ID", "cid"):
        result = asyncio.run(server.get_youtube_auth_url(playlists=False, stats=False, current_user={"id": "u1"}))
    from urllib.parse import parse_qs, urlparse
    params = parse_qs(urlparse(result["auth_url"]).query)
    assert params["scope"] == [server.YOUTUBE_UPLOAD_SCOPE]
    stored = fake_db.users.update_one.call_args.args[1]["$set"]
    assert stored["youtube_oauth_requested_scope"] == server.YOUTUBE_UPLOAD_SCOPE


def test_force_ssl_counts_for_uploads_and_stats():
    assert not server._youtube_upload_scope_missing([server.YOUTUBE_PLAYLIST_SCOPE])
    assert not server._youtube_stats_scope_missing([server.YOUTUBE_PLAYLIST_SCOPE])
    assert server._youtube_stats_scope_missing([server.YOUTUBE_UPLOAD_SCOPE])
    assert not server._youtube_stats_scope_missing(None)


def test_analytics_asks_for_stats_permission_when_missing():
    fake_db = MagicMock()
    fake_db.youtube_connections.find_one = AsyncMock(return_value={"scopes": [server.YOUTUBE_UPLOAD_SCOPE]})
    with patch.object(server, "db", fake_db), patch.object(server, "_ensure_pro_access", AsyncMock()):
        with pytest.raises(HTTPException) as exc:
            asyncio.run(server._build_channel_analytics_job_payload({"id": "u1"}))
    assert exc.value.status_code == 400
    assert exc.value.detail["code"] == server.YOUTUBE_STATS_PERMISSION_CODE
