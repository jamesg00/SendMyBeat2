"""Pro gifts in the server: the subscription status follows a running gift and drops it when it
expires, paying Pro users are unaffected, and only admins can give one (POST /api/admin/gift-pro)."""

import os
import sys
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from pydantic import ValidationError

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

rewards = server.rewards_service
_MISSING = object()


def _matches(doc, query):
    for key, cond in query.items():
        value = doc.get(key, _MISSING)
        if isinstance(cond, dict):
            if "$ne" in cond and value == cond["$ne"]:
                return False
        elif value != cond:
            return False
    return True


class FakeCollection:
    def __init__(self, *docs):
        self.docs = [dict(d) for d in docs]

    async def find_one(self, query, projection=None):
        return next((dict(d) for d in self.docs if _matches(d, query)), None)

    async def update_one(self, query, update, upsert=False):
        for doc in self.docs:
            if _matches(doc, query):
                doc.update(update.get("$set", {}))
                for k in update.get("$unset", {}):
                    doc.pop(k, None)
                for k, v in update.get("$push", {}).items():
                    doc.setdefault(k, []).append(v)
                return SimpleNamespace(modified_count=1, matched_count=1)
        return SimpleNamespace(modified_count=0, matched_count=0)


def _db_with(*users):
    return SimpleNamespace(users=FakeCollection(*users))


def _in(**delta):
    return (datetime.now(timezone.utc) + timedelta(**delta)).isoformat()


PAYING_PLUS = {"subscription_plan": "plus", "subscription_status": "active", "stripe_subscription_id": "sub_1",
               "stripe_customer_id": "cus_1"}
PAYING_PRO = {"subscription_plan": "max", "subscription_status": "active", "stripe_subscription_id": "sub_2",
              "stripe_customer_id": "cus_2"}


async def _status(user_doc):
    db = _db_with(user_doc)
    with patch.object(server, "db", db), \
            patch.object(server, "_get_user_monthly_llm_cost", AsyncMock(return_value=0.0)):
        status = await server.get_user_subscription_status(user_doc["id"])
        response = await server._subscription_response(status)
    return status, response, db


@pytest.mark.asyncio
async def test_free_user_with_an_active_gift_is_pro_with_pro_features():
    expires = _in(days=5)
    status, response, _ = await _status({"id": "u1", "gift_plan": "max", "gift_plan_expires_at": expires})
    assert status["plan"] == "max" and status["is_subscribed"] and status["pro_access"]
    assert status["counter"] == "reward"
    assert status["credits_total"] == rewards.REWARD_PRO_DAILY_AI_CREDITS
    assert status["upload_credits_total"] == rewards.REWARD_PRO_DAILY_UPLOAD_CREDITS
    assert response.plan == "max" and response.gift_plan == "max" and response.gift_expires_at == status["gift_expires_at"]
    assert server.datetime.fromisoformat(response.gift_expires_at) == server.datetime.fromisoformat(expires)
    out = server._paywall_detail({**status, "credits_remaining": 0}, "uploads")
    assert out["code"] == "needs_plan" and "free Pro" in out["message"]


@pytest.mark.asyncio
async def test_free_user_with_an_expired_gift_is_free_again():
    status, response, _ = await _status({"id": "u1", "gift_plan": "max", "gift_plan_expires_at": _in(seconds=-1)})
    assert status["plan"] == "free" and not status["is_subscribed"] and not status["pro_access"]
    assert status["counter"] == "starter"
    assert response.gift_plan is None and response.gift_expires_at is None


@pytest.mark.asyncio
async def test_paying_plus_user_gets_pro_and_pro_monthly_credits_during_the_gift():
    user = {"id": "u1", **PAYING_PLUS, "gift_plan": "max", "gift_plan_expires_at": _in(days=5),
            "plus_usage_month": server._current_month_key(), "plus_monthly_upload_used": 3}
    status, response, db = await _status(user)
    pro_limits = server._get_paid_plan_limits("max")
    assert status["plan"] == "max" and status["pro_access"] and status["counter"] == "monthly"
    assert status["upload_credits_total"] == pro_limits["upload_credits"]
    assert status["upload_credits_remaining"] == pro_limits["upload_credits"] - 3
    assert response.gift_expires_at
    # The real subscription fields are never changed by reading the status.
    stored = db.users.docs[0]
    assert stored["subscription_plan"] == "plus" and stored["subscription_status"] == "active"
    assert server._resolve_subscription_plan(stored) == "plus"


@pytest.mark.asyncio
async def test_paying_plus_user_is_back_on_plus_when_the_gift_expires():
    user = {"id": "u1", **PAYING_PLUS, "gift_plan": "max", "gift_plan_expires_at": _in(seconds=-1)}
    status, response, _ = await _status(user)
    assert status["plan"] == "plus" and not status["pro_access"]
    assert status["upload_credits_total"] == server._get_paid_plan_limits("plus")["upload_credits"]
    assert response.gift_plan is None


@pytest.mark.asyncio
async def test_paying_pro_user_is_unaffected_by_a_gift():
    with_gift, with_gift_response, _ = await _status({"id": "u1", **PAYING_PRO, "gift_plan": "max",
                                                      "gift_plan_expires_at": _in(days=5)})
    without, _, _ = await _status({"id": "u1", **PAYING_PRO})
    assert with_gift["plan"] == without["plan"] == "max"
    assert with_gift["counter"] == without["counter"] == "monthly"
    assert with_gift["credits_total"] == without["credits_total"]
    assert with_gift["upload_credits_total"] == without["upload_credits_total"]
    assert with_gift_response.gift_plan is None and with_gift_response.gift_expires_at is None


@pytest.mark.asyncio
async def test_only_admins_can_gift_pro():
    request = server.AdminGiftProRequest(user_ids=["u1"], reason="upload outage")
    db = _db_with({"id": "u1"})
    with patch.object(server, "db", db), patch.object(server, "_is_admin_user", return_value=False):
        with pytest.raises(server.HTTPException) as exc:
            await server.admin_gift_pro(request, {"id": "someone"})
    assert exc.value.status_code == 403
    assert "gift_plan" not in db.users.docs[0]


@pytest.mark.asyncio
async def test_admin_gift_pro_sets_a_seven_day_expiry_for_each_user():
    db = _db_with(
        {"id": "u1", "username": "free_user"},
        {"id": "u2", "username": "plus_user", **PAYING_PLUS},
        {"id": "u3", "username": "pro_user", **PAYING_PRO},
        {"id": "u4", "username": "long_gift", "gift_plan": "max", "gift_plan_expires_at": _in(days=20)},
    )
    request = server.AdminGiftProRequest(user_ids=["u1", "u2", "u3", "u4", "missing", "u1"], reason="upload outage")
    assert request.days == 7
    before = datetime.now(timezone.utc)
    with patch.object(server, "db", db), patch.object(server, "_is_admin_user", return_value=True):
        result = await server.admin_gift_pro(request, {"id": "admin"})
    after = datetime.now(timezone.utc)

    rows = {row["user_id"]: row for row in result["results"]}
    assert list(rows) == ["u1", "u2", "u3", "u4", "missing"]  # duplicates dropped
    for uid in ("u1", "u2", "u3"):
        expires = datetime.fromisoformat(rows[uid]["gift_expires_at"])
        assert before + timedelta(days=7) <= expires <= after + timedelta(days=7)
    assert rows["u1"]["status"] == "granted" and rows["u1"]["effective_plan"] == "max"
    assert rows["u2"]["real_plan"] == "plus" and rows["u2"]["effective_plan"] == "max"
    assert rows["u3"]["real_plan"] == "max" and rows["u3"].get("note")
    assert rows["u4"]["status"] == "kept_longer_gift"
    assert datetime.fromisoformat(rows["u4"]["gift_expires_at"]) > after + timedelta(days=19)
    assert rows["missing"]["status"] == "not_found"

    docs = {d["id"]: d for d in db.users.docs}
    assert docs["u1"]["gift_plan_reason"] == "upload outage" and docs["u1"]["gift_plan_granted_by"] == "admin"
    # Billing fields are untouched: the Plus subscriber is still Plus as far as Stripe is concerned.
    assert docs["u2"]["subscription_plan"] == "plus" and docs["u2"]["stripe_subscription_id"] == "sub_1"
    assert "subscription_plan" not in docs["u1"] and "stripe_customer_id" not in docs["u1"]


def test_gift_pro_request_limits_days():
    assert server.AdminGiftProRequest(user_ids=["u1"], days=31).days == 31
    for bad in (0, 32):
        with pytest.raises(ValidationError):
            server.AdminGiftProRequest(user_ids=["u1"], days=bad)
    with pytest.raises(ValidationError):
        server.AdminGiftProRequest(user_ids=[])
