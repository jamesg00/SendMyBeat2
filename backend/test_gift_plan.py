"""Pro gifts (services/gift_plan.py): Pro until gift_plan_expires_at, then the real plan again.

These tests use only the gift module, so they run without the server's dependencies.
The status and admin endpoint tests are in test_gift_plan_server.py.
"""

import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from services import gift_plan  # noqa: E402

NOW = datetime(2026, 12, 9, 18, 0, tzinfo=timezone.utc)


class FakeUsers:
    def __init__(self, *docs):
        self.docs = [dict(d) for d in docs]

    async def find_one(self, query, projection=None):
        for doc in self.docs:
            if doc.get("id") == query.get("id") and not (query.get("deleted") and doc.get("deleted")):
                return dict(doc)
        return None

    async def update_one(self, query, update):
        for doc in self.docs:
            if doc.get("id") == query.get("id"):
                doc.update(update.get("$set", {}))
                for k, v in update.get("$push", {}).items():
                    doc.setdefault(k, []).append(v)
                return SimpleNamespace(modified_count=1)
        return SimpleNamespace(modified_count=0)


def _db(*docs):
    return SimpleNamespace(users=FakeUsers(*docs))


def _gift(days_from_now):
    return {"gift_plan": "max", "gift_plan_expires_at": (NOW + timedelta(days=days_from_now)).isoformat()}


def test_an_active_gift_makes_a_free_user_pro():
    assert gift_plan.effective_plan("free", _gift(3), now=NOW) == "max"
    assert gift_plan.active_gift(_gift(3), now=NOW)["expires_at"] == (NOW + timedelta(days=3)).isoformat()


def test_an_active_gift_makes_a_plus_user_pro():
    assert gift_plan.effective_plan("plus", _gift(3), now=NOW) == "max"


def test_an_expired_gift_falls_back_to_the_real_plan():
    expired = {"gift_plan": "max", "gift_plan_expires_at": (NOW - timedelta(seconds=1)).isoformat()}
    assert gift_plan.active_gift(expired, now=NOW) is None
    assert gift_plan.effective_plan("free", expired, now=NOW) == "free"
    assert gift_plan.effective_plan("plus", expired, now=NOW) == "plus"
    # Ends exactly at the expiry time.
    at_expiry = {"gift_plan": "max", "gift_plan_expires_at": NOW.isoformat()}
    assert gift_plan.effective_plan("free", at_expiry, now=NOW) == "free"


def test_a_paying_pro_user_is_unaffected():
    assert gift_plan.effective_plan("max", _gift(3), now=NOW) == "max"
    assert gift_plan.effective_plan("max", {}, now=NOW) == "max"


def test_pro_alias_naive_times_and_bad_data():
    naive = {"gift_plan": "pro", "gift_plan_expires_at": (NOW + timedelta(days=1)).replace(tzinfo=None).isoformat()}
    assert gift_plan.effective_plan("free", naive, now=NOW) == "max"
    assert gift_plan.active_gift({"gift_plan": "max", "gift_plan_expires_at": "not a date"}, now=NOW) is None
    assert gift_plan.active_gift({"gift_plan": "plus", "gift_plan_expires_at": _gift(3)["gift_plan_expires_at"]}, now=NOW) is None
    assert gift_plan.active_gift({"gift_plan_expires_at": _gift(3)["gift_plan_expires_at"]}, now=NOW) is None
    assert gift_plan.active_gift(None, now=NOW) is None


def test_a_new_gift_never_shortens_a_longer_one():
    assert gift_plan.gift_expiry({}, 7, now=NOW) == NOW + timedelta(days=7)
    assert gift_plan.gift_expiry(_gift(20), 7, now=NOW) == NOW + timedelta(days=20)
    assert gift_plan.gift_expiry(_gift(2), 7, now=NOW) == NOW + timedelta(days=7)


def test_grant_writes_only_gift_fields_and_reports_each_user():
    db = _db(
        {"id": "u1", "username": "a", "subscription_plan": "plus", "subscription_status": "active",
         "stripe_subscription_id": "sub_1"},
        {"id": "u2", "username": "b", **_gift(20)},
    )
    first = asyncio.run(gift_plan.grant_gift(db, "u1", days=7, reason="upload outage", granted_by="admin", now=NOW))
    kept = asyncio.run(gift_plan.grant_gift(db, "u2", days=7, now=NOW))
    missing = asyncio.run(gift_plan.grant_gift(db, "nobody", days=7, now=NOW))

    assert first["status"] == "granted"
    assert first["gift_expires_at"] == (NOW + timedelta(days=7)).isoformat()
    assert kept["status"] == "kept_longer_gift"
    assert kept["gift_expires_at"] == (NOW + timedelta(days=20)).isoformat()
    assert missing == {"user_id": "nobody", "status": "not_found"}

    u1 = db.users.docs[0]
    assert u1["gift_plan"] == "max" and u1["gift_plan_reason"] == "upload outage"
    assert u1["gift_plan_granted_at"] == NOW.isoformat() and u1["gift_plan_granted_by"] == "admin"
    # The real subscription is untouched.
    assert u1["subscription_plan"] == "plus" and u1["subscription_status"] == "active"
    assert u1["stripe_subscription_id"] == "sub_1"
    # And a week later it is over by itself.
    assert gift_plan.effective_plan("plus", u1, now=NOW + timedelta(days=7, seconds=1)) == "plus"


def test_clean_user_ids_drops_blanks_and_duplicates():
    assert gift_plan.clean_user_ids([" u1 ", "", None, "u2", "u1"]) == ["u1", "u2"]
