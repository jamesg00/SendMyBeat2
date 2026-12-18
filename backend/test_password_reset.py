"""Optional email at sign-up and the free password reset (emailed one-hour link)."""

import os
import sys
from datetime import datetime, timedelta, timezone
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


def fake_request():
    return SimpleNamespace(headers={}, client=SimpleNamespace(host='203.0.113.9'))


def users_db(find_one=None, find_many=None):
    db = MagicMock()
    db.users.find_one = AsyncMock(return_value=find_one)
    cursor = MagicMock()
    cursor.to_list = AsyncMock(return_value=find_many or [])
    db.users.find = MagicMock(return_value=cursor)
    db.users.update_one = AsyncMock(return_value=SimpleNamespace(modified_count=1))
    return db


def test_email_is_optional_and_checked_at_signup():
    assert server.UserRegister(username='beatmaker', password='longenough').email is None
    assert server.UserRegister(username='beatmaker', password='longenough', email='  ').email is None
    assert server.UserRegister(username='beatmaker', password='longenough', email='Me@Example.com').email == 'me@example.com'
    with pytest.raises(ValueError):
        server.UserRegister(username='beatmaker', password='longenough', email='not-an-email')


@pytest.mark.asyncio
async def test_forgot_password_gives_the_same_answer_for_unknown_accounts():
    db = users_db(find_one=None)
    send = AsyncMock(return_value=True)
    with patch.object(server, 'db', db), patch.object(server, '_send_account_email', send), \
         patch.object(server, '_check_rate_limit_persistent', AsyncMock()):
        reply = await server.forgot_password(server.ForgotPasswordRequest(identifier='nobody'), fake_request())
    assert reply == server._FORGOT_PASSWORD_REPLY
    send.assert_not_called()


@pytest.mark.asyncio
async def test_forgot_password_emails_a_hashed_one_time_link():
    user = {'id': 'u1', 'username': 'beatmaker', 'email': 'me@example.com'}
    db = users_db(find_one=user)
    send = AsyncMock(return_value=True)
    with patch.object(server, 'db', db), patch.object(server, '_send_account_email', send), \
         patch.object(server, '_check_rate_limit_persistent', AsyncMock()), \
         patch.object(server, '_email_sending_configured', return_value=True):
        reply = await server.forgot_password(server.ForgotPasswordRequest(identifier='BeatMaker'), fake_request())
    assert reply == server._FORGOT_PASSWORD_REPLY
    to_email, _subject, message = send.call_args.args
    assert to_email == 'me@example.com' and 'beatmaker' in message
    token = message.split('reset-password?token=')[1].split()[0]
    saved = db.users.update_one.call_args.args[1]['$set']
    # Only the hash is stored, never the token itself.
    assert saved['password_reset_token_hash'] == server._password_reset_token_hash(token)
    assert token not in str(saved)


@pytest.mark.asyncio
async def test_reset_password_sets_the_new_password_and_clears_the_link():
    expires = (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat()
    user = {'id': 'u1', 'username': 'beatmaker', 'email': 'me@example.com',
            'password_reset_token_hash': server._password_reset_token_hash('t' * 43),
            'password_reset_expires_at': expires, 'created_at': datetime.now(timezone.utc).isoformat()}
    db = users_db(find_one=user)
    with patch.object(server, 'db', db), patch.object(server, '_check_rate_limit_persistent', AsyncMock()), \
         patch.object(server, '_ensure_producer_profile', AsyncMock()):
        result = await server.reset_password(
            server.ResetPasswordRequest(token='t' * 43, password='brand-new-pass'), fake_request()
        )
    assert result.access_token and result.user.username == 'beatmaker'
    update = db.users.update_one.call_args.args[1]
    assert server.bcrypt.verify('brand-new-pass', update['$set']['password_hash'])
    assert 'password_reset_token_hash' in update['$unset']


@pytest.mark.asyncio
async def test_reset_password_refuses_an_unknown_or_expired_link():
    db = users_db(find_one=None)
    with patch.object(server, 'db', db), patch.object(server, '_check_rate_limit_persistent', AsyncMock()):
        with pytest.raises(HTTPException) as exc:
            await server.reset_password(
                server.ResetPasswordRequest(token='x' * 43, password='brand-new-pass'), fake_request()
            )
    assert exc.value.status_code == 400
