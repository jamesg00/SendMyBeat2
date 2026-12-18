"""Launch week and streak rewards: free Plus without Stripe, never touching paying users."""

import os
import sys
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from pymongo.errors import DuplicateKeyError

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
            if "$exists" in cond and (value is not _MISSING) != cond["$exists"]:
                return False
            if "$lt" in cond and not (value is not _MISSING and value < cond["$lt"]):
                return False
        elif cond is None:
            if value not in (None, _MISSING):
                return False
        elif value != cond:
            return False
    return True


class FakeCollection:
    def __init__(self, key="id"):
        self.docs = []
        self.key = key

    async def find_one(self, query, projection=None):
        return next((dict(d) for d in self.docs if _matches(d, query)), None)

    async def insert_one(self, doc):
        if "_id" in doc and any(d.get("_id") == doc["_id"] for d in self.docs):
            raise DuplicateKeyError("dup")
        self.docs.append(dict(doc))

    async def delete_one(self, query):
        self.docs = [d for d in self.docs if not _matches(d, query)]

    def _apply(self, doc, update, inserting=False):
        for k, v in update.get("$set", {}).items():
            doc[k] = v
        for k in update.get("$unset", {}):
            doc.pop(k, None)
        for k, v in update.get("$inc", {}).items():
            doc[k] = doc.get(k, 0) + v
        for k, v in update.get("$push", {}).items():
            doc.setdefault(k, []).append(v)
        if inserting:
            for k, v in update.get("$setOnInsert", {}).items():
                doc[k] = v

    async def update_one(self, query, update, upsert=False):
        for doc in self.docs:
            if _matches(doc, query):
                self._apply(doc, update)
                return SimpleNamespace(modified_count=1)
        if upsert:
            doc = {k: v for k, v in query.items() if not isinstance(v, dict)}
            self._apply(doc, update, inserting=True)
            self.docs.append(doc)
        return SimpleNamespace(modified_count=0)

    async def find_one_and_update(self, query, update):
        for doc in self.docs:
            if _matches(doc, query):
                before = dict(doc)
                self._apply(doc, update)
                return before
        return None


class FakeDB:
    def __init__(self):
        self.users = FakeCollection()
        self.promotions = FakeCollection()
        self.promotion_claims = FakeCollection()


def _db_with(*users):
    db = FakeDB()
    for user in users:
        db.users.docs.append(dict(user))
    return db


NOW = datetime(2026, 12, 1, 18, 0, tzinfo=timezone.utc)


@pytest.mark.asyncio
async def test_launch_week_goes_to_the_first_signups_only():
    db = _db_with(*[{"id": f"u{i}", "email": f"p{i}@x.com"} for i in range(4)])
    with patch.object(rewards, "LAUNCH_WEEK_SPOTS", 3):
        results = [await rewards.maybe_grant_launch_week(db, {"id": f"u{i}", "email": f"p{i}@x.com"}, now=NOW)
                   for i in range(4)]
    assert [bool(r) for r in results] == [True, True, True, False]
    assert results[0] == (NOW + timedelta(days=7)).isoformat()
    assert (await db.promotions.find_one({"_id": "launch_week"}))["granted"] == 3
    # The one that missed out isn't marked as claimed.
    late = await db.users.find_one({"id": "u3"})
    assert "launch_week_granted_at" not in late and "reward_plus_until" not in late
    assert await db.promotion_claims.find_one({"_id": "launch_week:p3@x.com"}) is None


@pytest.mark.asyncio
async def test_launch_week_is_once_per_account_and_per_email():
    db = _db_with({"id": "u1", "email": "a@x.com"}, {"id": "u2", "email": "a@x.com"})
    assert await rewards.maybe_grant_launch_week(db, {"id": "u1", "email": "a@x.com"}, now=NOW)
    assert await rewards.maybe_grant_launch_week(db, {"id": "u1", "email": "a@x.com"}, now=NOW) is None
    # Same email again (a deleted account signing up again).
    assert await rewards.maybe_grant_launch_week(db, {"id": "u2", "email": "A@x.com"}, now=NOW) is None
    assert (await db.promotions.find_one({"_id": "launch_week"}))["granted"] == 1


@pytest.mark.asyncio
async def test_a_launch_week_problem_never_breaks_signup():
    broken = SimpleNamespace(promotion_claims=SimpleNamespace(insert_one=AsyncMock(side_effect=RuntimeError("down"))))
    assert await rewards.maybe_grant_launch_week(broken, {"id": "u1", "email": "a@x.com"}, now=NOW) is None


@pytest.mark.asyncio
async def test_streak_counts_each_day_once_and_restarts_after_a_gap():
    db = _db_with({"id": "u1"})
    day = NOW
    assert await rewards.record_activity(db, "u1", now=day) == 1
    assert await rewards.record_activity(db, "u1", now=day + timedelta(hours=2)) is None
    assert await rewards.record_activity(db, "u1", now=day + timedelta(days=1)) == 2
    assert await rewards.record_activity(db, "u1", now=day + timedelta(days=3)) == 1
    assert await rewards.record_activity(db, "guest:abc", now=day) is None
    doc = await db.users.find_one({"id": "u1"})
    assert rewards.streak_state(doc, now=day + timedelta(days=3)) == {"days": 1, "today": True}
    assert rewards.streak_state(doc, now=day + timedelta(days=4)) == {"days": 1, "today": False}
    assert rewards.streak_state(doc, now=day + timedelta(days=5)) == {"days": 0, "today": False}


def test_a_reward_is_due_every_seventh_day():
    assert [d for d in range(1, 22) if rewards.streak_reward_due(d)] == [7, 14, 21]
    assert not rewards.streak_reward_due(None)


@pytest.mark.asyncio
async def test_reward_time_stacks_and_expires():
    db = _db_with({"id": "u1"})
    until = await rewards.grant_plus(db, "u1", kind="launch_week", duration=timedelta(days=7), now=NOW)
    until = await rewards.grant_plus(db, "u1", kind="streak", duration=timedelta(hours=24), now=NOW)
    assert until == (NOW + timedelta(days=8)).isoformat()
    doc = await db.users.find_one({"id": "u1"})
    assert rewards.active_reward(doc, now=NOW) == {"kind": "streak", "ends_at": until, "plan": "plus"}
    assert rewards.active_reward(doc, now=NOW + timedelta(days=8, seconds=1)) is None


@pytest.mark.asyncio
async def test_seventh_day_gives_a_free_user_a_plus_day():
    db = _db_with({"id": "u1", "streak_days": 6, "streak_last_day": (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()})
    with patch.object(server, "db", db):
        await server._record_reward_activity("u1")
    doc = await db.users.find_one({"id": "u1"})
    assert doc["streak_days"] == 7 and doc["reward_plus_kind"] == "streak"
    assert rewards.active_reward(doc) is not None


@pytest.mark.asyncio
async def test_paying_users_never_get_streak_grants():
    yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
    db = _db_with({"id": "u1", "streak_days": 6, "streak_last_day": yesterday,
                   "subscription_plan": "plus", "subscription_status": "active", "stripe_subscription_id": "sub_1"})
    with patch.object(server, "db", db):
        await server._record_reward_activity("u1")
    doc = await db.users.find_one({"id": "u1"})
    assert doc["streak_days"] == 7 and "reward_plus_until" not in doc


def _status_for(user_doc):
    db = _db_with(user_doc)
    return patch.object(server, "db", db), patch.object(server, "_get_user_monthly_llm_cost", AsyncMock(return_value=0.0))


@pytest.mark.asyncio
async def test_status_during_a_reward_is_plus_with_daily_credits():
    future = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    p_db, p_cost = _status_for({"id": "u1", "reward_plus_until": future, "reward_plus_kind": "launch_week",
                                "daily_usage_count": 4})
    with p_db, p_cost:
        status = await server.get_user_subscription_status("u1")
        response = await server._subscription_response(status)
    assert status["plan"] == "plus" and status["is_subscribed"] and status["counter"] == "reward"
    assert status["credits_remaining"] == rewards.REWARD_DAILY_AI_CREDITS - 4
    assert response.reward_plus and response.reward_kind == "launch_week" and response.reward_ends_at
    assert server._paywall_detail({**status, "credits_remaining": 0}, "generations")["code"] == "needs_plan"


@pytest.mark.asyncio
async def test_status_after_a_reward_ends_is_free_again():
    past = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
    p_db, p_cost = _status_for({"id": "u1", "reward_plus_until": past, "reward_plus_kind": "streak"})
    with p_db, p_cost:
        status = await server.get_user_subscription_status("u1")
    assert status["plan"] == "free" and not status["is_subscribed"] and not status["reward_plus"]
    assert status["streak_reward_available"]


@pytest.mark.asyncio
async def test_a_reward_never_changes_a_paying_users_plan():
    future = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    p_db, p_cost = _status_for({"id": "u1", "reward_plus_until": future, "reward_plus_kind": "launch_week",
                                "subscription_plan": "max", "subscription_status": "active",
                                "stripe_subscription_id": "sub_1"})
    with p_db, p_cost:
        status = await server.get_user_subscription_status("u1")
    assert status["plan"] == "max" and status["counter"] == "monthly"
    assert not status["reward_plus"] and not status["streak_reward_available"]


# ---- beat battle prize: an admin gift of Pro ----------------------------------------------------


@pytest.mark.asyncio
async def test_a_pro_gift_stays_pro_when_a_streak_day_lands_on_top():
    db = _db_with({"id": "u1"})
    await rewards.grant_plus(db, "u1", kind="beat_battle", duration=timedelta(days=7), now=NOW, plan="max")
    until = await rewards.grant_plus(db, "u1", kind="streak", duration=timedelta(hours=24), now=NOW)
    doc = await db.users.find_one({"id": "u1"})
    assert rewards.active_reward(doc, now=NOW) == {"kind": "beat_battle", "ends_at": until, "plan": "max"}
    assert until == (NOW + timedelta(days=8)).isoformat()


@pytest.mark.asyncio
async def test_a_pro_gift_on_top_of_launch_week_becomes_pro():
    db = _db_with({"id": "u1"})
    await rewards.grant_plus(db, "u1", kind="launch_week", duration=timedelta(days=7), now=NOW)
    await rewards.grant_plus(db, "u1", kind="beat_battle", duration=timedelta(days=7), now=NOW, plan="max")
    doc = await db.users.find_one({"id": "u1"})
    assert rewards.active_reward(doc, now=NOW)["plan"] == "max"


@pytest.mark.asyncio
async def test_status_during_a_pro_gift_is_pro_with_pro_features():
    future = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    p_db, p_cost = _status_for({"id": "u1", "reward_plus_until": future, "reward_plus_kind": "beat_battle",
                                "reward_plan": "max"})
    with p_db, p_cost:
        status = await server.get_user_subscription_status("u1")
        response = await server._subscription_response(status)
    assert status["plan"] == "max" and status["pro_access"] and status["counter"] == "reward"
    assert status["credits_total"] == rewards.REWARD_PRO_DAILY_AI_CREDITS
    assert response.reward_plan == "max" and response.reward_kind == "beat_battle"


@pytest.mark.asyncio
async def test_only_admins_can_gift_a_plan():
    request = server.AdminGiftPlanRequest(plan="max", days=7, reason="beat_battle")
    with patch.object(server, "_is_admin_user", return_value=False):
        with pytest.raises(server.HTTPException) as exc:
            await server.admin_gift_plan("u1", request, {"id": "someone"})
    assert exc.value.status_code == 403


@pytest.mark.asyncio
async def test_admin_gives_the_battle_winner_a_pro_week_and_can_take_it_back():
    db = _db_with({"id": "u1", "username": "winner"})
    request = server.AdminGiftPlanRequest(plan="max", days=7, reason="beat_battle")
    with patch.object(server, "db", db), patch.object(server, "_is_admin_user", return_value=True):
        result = await server.admin_gift_plan("u1", request, {"id": "admin"})
        assert result["reward_plan"] == "max"
        assert rewards.active_reward(await db.users.find_one({"id": "u1"}))["plan"] == "max"
        await server.admin_gift_plan("u1", server.AdminGiftPlanRequest(plan="none", days=0), {"id": "admin"})
    assert rewards.active_reward(await db.users.find_one({"id": "u1"})) is None


@pytest.mark.asyncio
async def test_no_gift_for_someone_who_already_pays():
    db = _db_with({"id": "u1", "subscription_plan": "plus", "subscription_status": "active", "stripe_subscription_id": "s"})
    request = server.AdminGiftPlanRequest(plan="max", days=7, reason="beat_battle")
    with patch.object(server, "db", db), patch.object(server, "_is_admin_user", return_value=True):
        with pytest.raises(server.HTTPException) as exc:
            await server.admin_gift_plan("u1", request, {"id": "admin"})
    assert exc.value.status_code == 409


# The reward shows in Stripe as a trialing subscription with no card, which Stripe cancels at the end.

class _StripeStub:
    def __init__(self):
        self.created, self.modified, self.cancelled = [], [], []
        self.subs = {}

    def customer_create(self, **kwargs):
        return {"id": "cus_new"}

    def sub_create(self, **kwargs):
        sub = {"id": f"sub_r{len(self.created) + 1}", "status": "trialing",
               "items": {"data": [{"id": "si_1", "price": {"id": kwargs["items"][0]["price"]}}]}, **kwargs}
        self.created.append(kwargs)
        self.subs[sub["id"]] = sub
        return sub

    def sub_retrieve(self, sub_id, **kwargs):
        return self.subs[sub_id]

    def sub_modify(self, sub_id, **kwargs):
        self.modified.append((sub_id, kwargs))
        return self.subs[sub_id]

    def sub_cancel(self, sub_id, **kwargs):
        self.cancelled.append(sub_id)
        self.subs[sub_id]["status"] = "canceled"


def _stripe_patches(stub):
    return [
        patch.object(server.stripe, "api_key", "sk_test_mock"),
        patch.object(server.stripe.Customer, "create", side_effect=stub.customer_create),
        patch.object(server.stripe.Subscription, "create", side_effect=stub.sub_create),
        patch.object(server.stripe.Subscription, "retrieve", side_effect=stub.sub_retrieve),
        patch.object(server.stripe.Subscription, "modify", side_effect=stub.sub_modify),
        patch.object(server.stripe.Subscription, "cancel", side_effect=stub.sub_cancel),
        patch.object(server, "_stripe_price_id", AsyncMock(side_effect=lambda plan: f"price_{plan}")),
    ]


async def _run_sync(db, stub, user_id="u1"):
    patches = [patch.object(server, "db", db)] + _stripe_patches(stub)
    for p in patches:
        p.start()
    try:
        await server._sync_reward_to_stripe(user_id)
    finally:
        for p in reversed(patches):
            p.stop()


@pytest.mark.asyncio
async def test_a_reward_shows_in_stripe_as_a_free_trial_that_cancels_itself():
    until = datetime.now(timezone.utc) + timedelta(days=7)
    db = _db_with({"id": "u1", "email": "a@x.com", "reward_plus_until": until.isoformat(), "reward_plus_kind": "launch_week"})
    stub = _StripeStub()
    await _run_sync(db, stub)
    assert len(stub.created) == 1
    created = stub.created[0]
    assert created["customer"] == "cus_new" and created["items"] == [{"price": "price_plus"}]
    assert created["trial_end"] == int(datetime.fromisoformat(until.isoformat()).timestamp())
    assert created["trial_settings"] == {"end_behavior": {"missing_payment_method": "cancel"}}
    assert created["metadata"]["free_reward"] == "1"
    doc = await db.users.find_one({"id": "u1"})
    assert doc["reward_stripe_subscription_id"] == "sub_r1" and doc["stripe_customer_id"] == "cus_new"
    # More reward time moves the same trial's end instead of adding a second subscription.
    await db.users.update_one({"id": "u1"}, {"$set": {"reward_plus_until": (until + timedelta(days=1)).isoformat()}})
    await _run_sync(db, stub)
    assert len(stub.created) == 1 and stub.modified[0][1]["proration_behavior"] == "none"


@pytest.mark.asyncio
async def test_a_paying_user_never_gets_a_reward_subscription():
    until = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    db = _db_with({"id": "u1", "reward_plus_until": until, "subscription_plan": "plus",
                   "subscription_status": "active", "stripe_subscription_id": "sub_paid"})
    stub = _StripeStub()
    await _run_sync(db, stub)
    assert stub.created == []


@pytest.mark.asyncio
async def test_an_ended_reward_cancels_its_stripe_subscription():
    past = (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()
    db = _db_with({"id": "u1", "reward_plus_until": past, "reward_stripe_subscription_id": "sub_r9"})
    stub = _StripeStub()
    stub.subs["sub_r9"] = {"id": "sub_r9", "status": "trialing"}
    await _run_sync(db, stub)
    assert stub.cancelled == ["sub_r9"]
    assert "reward_stripe_subscription_id" not in await db.users.find_one({"id": "u1"})


def test_reward_subscriptions_are_never_taken_as_the_paid_plan():
    assert server._is_reward_subscription({"metadata": {"free_reward": "1"}})
    assert not server._is_reward_subscription({"metadata": {}})
