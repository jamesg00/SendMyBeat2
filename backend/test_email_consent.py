"""Email consent: the sign-up checkbox, the Settings toggle, the unsubscribe link, and news
emails (Beat of the Week) skipping producers who didn't say yes."""

import os
import sys
from types import SimpleNamespace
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
from services import email_consent
from services import beat_of_week


def fake_request():
    return SimpleNamespace(headers={}, client=SimpleNamespace(host='203.0.113.9'))


def test_only_a_yes_counts():
    assert email_consent.can_email({"email_opt_in": True})
    assert not email_consent.can_email({"email_opt_in": False})
    assert not email_consent.can_email({"email_opt_in": None})
    assert not email_consent.can_email({})
    assert not email_consent.can_email(None)
    assert not email_consent.can_email({"email_opt_in": True, "deleted": True})


def test_consent_fields_record_when_and_where():
    fields = email_consent.consent_fields(True, "signup")
    assert fields["email_opt_in"] is True
    assert fields["email_opt_in_source"] == "signup"
    assert fields["email_opt_in_at"].endswith("+00:00")
    assert email_consent.consent_fields(False, "nonsense")["email_opt_in_source"] == "settings"


def test_unsubscribe_token_round_trip_and_tamper():
    token = email_consent.make_unsubscribe_token("user-123", "secret")
    assert email_consent.read_unsubscribe_token(token, "secret") == "user-123"
    assert email_consent.read_unsubscribe_token(token, "other-secret") is None
    other = email_consent.make_unsubscribe_token("user-456", "secret")
    forged = token.split(".")[0] + "." + other.split(".")[1]
    assert email_consent.read_unsubscribe_token(forged, "secret") is None
    for bad in ["", None, "garbage", "a.b.c", "!!!.???"]:
        assert email_consent.read_unsubscribe_token(bad, "secret") is None


def test_marketing_filter_needs_a_yes():
    assert email_consent.MARKETING_EMAIL_FILTER["email_opt_in"] is True


def test_congrats_email_has_the_unsubscribe_link():
    email = beat_of_week.congrats_email(
        username="alx", video_id="dQw4w9WgXcQ", unsubscribe_url="https://www.sendmybeat.com/unsubscribe?token=abc"
    )
    assert "unsubscribe?token=abc" in email["text"]
    assert "unsubscribe?token=abc" in email["html"]
    plain = beat_of_week.congrats_email(username="alx", video_id="dQw4w9WgXcQ")
    assert "Unsubscribe" not in plain["html"]


@pytest.mark.asyncio
async def test_signup_checkbox_is_saved_with_the_producer_name():
    db = MagicMock()
    db.users.find_one = AsyncMock(side_effect=[
        {"id": "u1", "username": "producer123456", "needs_producer_name": True, "created_at": "2026-12-01T00:00:00+00:00"},
        None,
    ])
    db.users.update_one = AsyncMock(return_value=SimpleNamespace(modified_count=1))
    db.producer_profiles.update_one = AsyncMock()
    with patch.object(server, "db", db), \
            patch.object(server, "_check_rate_limit_persistent", AsyncMock()), \
            patch.object(server, "_ensure_producer_profile", AsyncMock()):
        resp = await server.set_producer_name(
            server.ProducerNameRequest(name="metro", email_opt_in=True), {"id": "u1"}
        )
    sets = [call.args[1].get("$set", {}) for call in db.users.update_one.call_args_list]
    consent = next(s for s in sets if "email_opt_in" in s)
    assert consent["email_opt_in"] is True and consent["email_opt_in_source"] == "signup"
    assert resp.user.email_opt_in is True


@pytest.mark.asyncio
async def test_older_apps_without_the_checkbox_leave_it_unasked():
    db = MagicMock()
    db.users.find_one = AsyncMock(side_effect=[
        {"id": "u1", "username": "producer123456", "needs_producer_name": True, "created_at": "2026-12-01T00:00:00+00:00"},
        None,
    ])
    db.users.update_one = AsyncMock(return_value=SimpleNamespace(modified_count=1))
    db.producer_profiles.update_one = AsyncMock()
    with patch.object(server, "db", db), \
            patch.object(server, "_check_rate_limit_persistent", AsyncMock()), \
            patch.object(server, "_ensure_producer_profile", AsyncMock()):
        resp = await server.set_producer_name(server.ProducerNameRequest(name="metro"), {"id": "u1"})
    sets = [call.args[1].get("$set", {}) for call in db.users.update_one.call_args_list]
    assert not any("email_opt_in" in s for s in sets)
    assert resp.user.email_opt_in is None


@pytest.mark.asyncio
async def test_settings_toggle_saves_the_choice():
    db = MagicMock()
    db.users.update_one = AsyncMock()
    with patch.object(server, "db", db):
        resp = await server.update_email_preferences(server.EmailPreferencesRequest(email_opt_in=False), {"id": "u9"})
    assert resp["email_opt_in"] is False
    query, update = db.users.update_one.call_args.args
    assert query == {"id": "u9"}
    assert update["$set"]["email_opt_in"] is False
    assert update["$set"]["email_opt_in_source"] == "settings"


@pytest.mark.asyncio
async def test_unsubscribe_link_turns_emails_off_and_back_on():
    token = email_consent.make_unsubscribe_token("u7", server.JWT_SECRET)
    db = MagicMock()
    db.users.update_one = AsyncMock(return_value=SimpleNamespace(matched_count=1))
    with patch.object(server, "db", db), patch.object(server, "_check_rate_limit_persistent", AsyncMock()):
        off = await server.email_unsubscribe(fake_request(), token=token)
        on = await server.email_resubscribe(fake_request(), token=token)
    assert off["email_opt_in"] is False and on["email_opt_in"] is True
    first_query, first_update = db.users.update_one.call_args_list[0].args
    assert first_query["id"] == "u7"
    assert first_update["$set"]["email_opt_in"] is False
    assert first_update["$set"]["email_opt_in_source"] == "unsubscribe_link"


@pytest.mark.asyncio
async def test_a_bad_unsubscribe_link_changes_nothing():
    db = MagicMock()
    db.users.update_one = AsyncMock()
    with patch.object(server, "db", db), patch.object(server, "_check_rate_limit_persistent", AsyncMock()):
        with pytest.raises(HTTPException) as err:
            await server.email_unsubscribe(fake_request(), token="forged.token")
    assert err.value.status_code == 400
    db.users.update_one.assert_not_called()


def _botw_db(opt_in):
    db = MagicMock()
    collection = MagicMock()
    collection.update_many = AsyncMock()
    collection.insert_one = AsyncMock()
    db.__getitem__.return_value = collection
    db.users.find_one = AsyncMock(return_value={"id": "p1", "email_opt_in": opt_in})
    return db


@pytest.mark.asyncio
@pytest.mark.parametrize("opt_in,expected", [(None, "not_opted_in"), (False, "not_opted_in"), (True, "sent")])
async def test_beat_of_week_congrats_only_go_to_producers_who_said_yes(opt_in, expected):
    db = _botw_db(opt_in)
    send = AsyncMock(return_value=True)
    request = server.BeatOfWeekRequest(
        user_id="p1", youtube_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ", send_email=True
    )
    with patch.object(server, "db", db), \
            patch.object(server, "_require_admin", MagicMock()), \
            patch.object(server, "_beat_of_week_producer", AsyncMock(return_value={"username": "alx"})), \
            patch.object(server, "_beat_of_week_recipient", AsyncMock(return_value="alx@example.com")), \
            patch.object(server, "_email_sending_configured", MagicMock(return_value=True)), \
            patch.object(server, "_invalidate_beat_of_week_cache", MagicMock()), \
            patch.object(server, "_send_account_email", send):
        resp = await server.admin_set_beat_of_week(request, {"id": "admin"})
    assert resp["email_status"] == expected
    if expected == "sent":
        assert "/api/email/unsubscribe?token=" in send.call_args.kwargs["unsubscribe_url"]
    else:
        send.assert_not_called()


def test_smtp_news_email_carries_one_click_unsubscribe_headers():
    sent = {}

    class FakeSMTP:
        def __init__(self, *a, **k):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def starttls(self, **k):
            pass

        def login(self, *a):
            pass

        def send_message(self, msg):
            sent["msg"] = msg

    with patch.object(server, "SMTP_HOST", "smtp.example.com"), \
            patch.object(server, "SMTP_FROM", "hi@example.com"), \
            patch.object(server, "SMTP_PORT", 587), \
            patch.object(server, "SMTP_USER", ""), \
            patch("smtplib.SMTP", FakeSMTP):
        assert server._send_smtp_email("a@b.com", "s", "m", unsubscribe_url="https://api.example.com/api/email/unsubscribe?token=x")
    assert sent["msg"]["List-Unsubscribe"] == "<https://api.example.com/api/email/unsubscribe?token=x>"
    assert sent["msg"]["List-Unsubscribe-Post"] == "List-Unsubscribe=One-Click"


def test_existing_accounts_default_skips_anyone_who_chose():
    f = email_consent.EXISTING_ACCOUNTS_FILTER
    assert f["email_opt_in"] is None
    assert f["needs_producer_name"] == {"$ne": True}
    assert email_consent.consent_fields(True, "existing_account")["email_opt_in_source"] == "existing_account"
