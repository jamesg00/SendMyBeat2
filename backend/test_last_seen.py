"""Last-seen tracking (services/last_seen.py): one write per producer per Pacific day, and the
daily visitors summary on the Growth board. Runs without the server's dependencies."""

import asyncio
import os
import sys
from datetime import datetime, timezone
from types import SimpleNamespace

backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from services import last_seen  # noqa: E402


class FakeUsers:
    def __init__(self, *docs):
        self.docs = [dict(d) for d in docs]
        self.writes = 0

    async def update_one(self, query, update):
        for doc in self.docs:
            if doc.get("id") != query.get("id"):
                continue
            if doc.get("last_seen_day") == query.get("last_seen_day", {}).get("$ne"):
                return SimpleNamespace(modified_count=0)
            self.writes += 1
            doc.update(update["$set"])
            for key, value in update.get("$addToSet", {}).items():
                days = doc.setdefault(key, [])
                if value not in days:
                    days.append(value)
            return SimpleNamespace(modified_count=1)
        return SimpleNamespace(modified_count=0)


def run(coro):
    return asyncio.run(coro)


def test_pacific_day_uses_los_angeles_not_utc():
    # 03:30 UTC on Dec 9 is still the evening of Dec 8 in California.
    assert last_seen.pacific_day(datetime(2026, 12, 9, 3, 30, tzinfo=timezone.utc)) == "2026-12-08"
    assert last_seen.pacific_day("2026-12-09T09:00:00") == "2026-12-09"
    assert last_seen.pacific_day("not a date") is None


def test_record_seen_writes_once_per_day():
    users = FakeUsers({"id": "u1"})
    db = SimpleNamespace(users=users)
    morning = datetime(2026, 12, 9, 17, 0, tzinfo=timezone.utc)
    assert run(last_seen.record_seen(db, {"id": "u1"}, now=morning)) is True
    doc = users.docs[0]
    assert doc["last_seen_day"] == "2026-12-09"
    assert doc["active_days"] == ["2026-12-09"]
    # Later the same day the user doc already says today: no write at all.
    assert run(last_seen.record_seen(db, {"id": "u1", "last_seen_day": "2026-12-09"}, now=morning)) is False
    assert users.writes == 1
    # Next day adds a second active day.
    next_day = datetime(2026, 12, 10, 17, 0, tzinfo=timezone.utc)
    assert run(last_seen.record_seen(db, dict(doc), now=next_day)) is True
    assert doc["active_days"] == ["2026-12-09", "2026-12-10"]


def test_record_seen_never_raises():
    class Broken:
        async def update_one(self, *a, **k):
            raise RuntimeError("mongo down")

    db = SimpleNamespace(users=Broken())
    assert run(last_seen.record_seen(db, {"id": "u1"})) is False
    assert run(last_seen.record_seen(None, {"id": "u1"})) is False
    assert run(last_seen.record_seen(db, None)) is False


def test_summarize_splits_new_and_returning():
    users = [
        # Signed up Dec 3 (Pacific), seen Dec 3, 4 and Dec 10 (a week later).
        {"id": "a", "created_at": datetime(2026, 12, 3, 20, tzinfo=timezone.utc), "active_days": ["2026-12-03", "2026-12-04", "2026-12-10"]},
        # Signed up Dec 8 and never came back.
        {"id": "b", "created_at": "2026-12-08T22:00:00+00:00", "active_days": ["2026-12-08"]},
        # Old account seen on Dec 8.
        {"id": "c", "created_at": "2026-03-01T00:00:00", "active_days": ["2026-12-08"]},
    ]
    out = last_seen.summarize(users, today="2026-12-10", days=14)
    by_day = {row["day"]: row for row in out["trend"]}
    assert len(out["trend"]) == 14
    assert by_day["2026-12-08"] == {"day": "2026-12-08", "visitors": 2, "new": 1, "returning": 1}
    assert by_day["2026-12-04"]["returning"] == 1
    assert out["today"]["visitors"] == 1
    assert out["signups"] == 2
    assert out["came_back"] == 1
    assert out["came_back_7d"] == 1
    assert out["tracked_since"] == "2026-12-03"


def test_summarize_empty():
    out = last_seen.summarize([], today="2026-12-10", days=7)
    assert out["tracked_since"] is None
    assert [row["visitors"] for row in out["trend"]] == [0] * 7
