"""Launch week, streak reward and admin gifts wired into server.py."""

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


def _future(days=3):
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def test_a_gift_gives_the_plan_and_a_paid_plan_still_wins_when_higher():
    assert server._resolve_subscription_plan({'comp_plan': 'plus', 'comp_until': _future()}) == 'plus'
    paying_pro = {'subscription_plan': 'max', 'subscription_status': 'active', 'stripe_subscription_id': 's',
                  'comp_plan': 'plus', 'comp_until': _future()}
    assert server._resolve_subscription_plan(paying_pro) == 'max'
    ended = {'comp_plan': 'max', 'comp_until': (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()}
    assert server._resolve_subscription_plan(ended) == 'free'


@pytest.mark.asyncio
async def test_status_for_a_gifted_account_has_no_billing():
    user = {'id': 'u1', 'comp_plan': 'plus', 'comp_until': _future(), 'comp_source': 'launch_week',
            'plus_usage_month': server._current_month_key()}
    db = MagicMock()
    db.users.find_one = AsyncMock(return_value=user)
    with patch.object(server, 'db', db), patch.object(server, '_get_user_monthly_llm_cost', AsyncMock(return_value=0.0)):
        status = await server.get_user_subscription_status('u1')
    assert status['plan'] == 'plus' and status['is_subscribed'] is True
    assert status['has_billing'] is False and status['comp_source'] == 'launch_week'
    assert status['streak']['eligible'] is True


@pytest.mark.asyncio
async def test_launch_week_gives_plus_while_spots_are_left():
    db = MagicMock()
    db.promo_counters.update_one = AsyncMock()
    db.promo_counters.find_one_and_update = AsyncMock(return_value={'_id': 'launch_week', 'granted': 3})
    db.users.update_one = AsyncMock()
    with patch.object(server, 'db', db):
        fields = await server._maybe_grant_launch_week('u1')
    assert fields['comp_plan'] == 'plus' and fields['comp_source'] == 'launch_week'
    db.users.update_one.assert_awaited_once()


@pytest.mark.asyncio
async def test_launch_week_gives_nothing_once_full():
    db = MagicMock()
    db.promo_counters.update_one = AsyncMock()
    db.promo_counters.find_one_and_update = AsyncMock(return_value=None)
    db.users.update_one = AsyncMock()
    with patch.object(server, 'db', db):
        assert await server._maybe_grant_launch_week('u1') == {}
    db.users.update_one.assert_not_awaited()


@pytest.mark.asyncio
async def test_the_seventh_day_in_a_row_earns_a_plus_day():
    yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
    user = {'id': 'u1', 'use_streak_days': 6, 'use_streak_last_day': yesterday}
    db = MagicMock()
    db.users.find_one = AsyncMock(return_value=user)
    db.users.update_one = AsyncMock(return_value=SimpleNamespace(modified_count=1))
    with patch.object(server, 'db', db):
        reward = await server._record_daily_use('u1')
    assert reward['type'] == 'streak' and reward['streak_days'] == 7 and reward['days_granted'] == 1
    assert db.users.update_one.await_count == 2


@pytest.mark.asyncio
async def test_paying_members_keep_their_streak_but_get_no_gift():
    yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
    user = {'id': 'u1', 'use_streak_days': 6, 'use_streak_last_day': yesterday,
            'subscription_plan': 'plus', 'subscription_status': 'active', 'stripe_subscription_id': 's'}
    db = MagicMock()
    db.users.find_one = AsyncMock(return_value=user)
    db.users.update_one = AsyncMock(return_value=SimpleNamespace(modified_count=1))
    with patch.object(server, 'db', db):
        assert await server._record_daily_use('u1') is None
    assert db.users.update_one.await_count == 1


@pytest.mark.asyncio
async def test_only_admins_can_gift_a_plan():
    request = server.AdminGrantPlanRequest(plan='max', days=7, source='beat_battle')
    with pytest.raises(HTTPException) as exc:
        await server.admin_grant_plan('u2', request, {'id': 'not-admin'})
    assert exc.value.status_code == 403


@pytest.mark.asyncio
async def test_admin_gifts_a_pro_week():
    db = MagicMock()
    db.users.find_one = AsyncMock(return_value={'id': 'u2', 'username': 'winner'})
    db.users.update_one = AsyncMock()
    db.plan_grants.insert_one = AsyncMock()
    request = server.AdminGrantPlanRequest(plan='max', days=7, source='beat_battle')
    with patch.object(server, 'db', db), patch.object(server, '_is_admin_user', return_value=True):
        result = await server.admin_grant_plan('u2', request, {'id': 'admin'})
    assert result['comp_plan'] == 'max'
    db.plan_grants.insert_one.assert_awaited_once()
