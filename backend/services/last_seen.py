"""Last-seen tracking: which Pacific days each signed-in producer used the site or the phone app.

Before this, only actions (tag runs, uploads) left a date behind, so a producer who came back
just to look around was invisible. Now the first authenticated request of each Pacific day
saves two fields on the user doc:

- ``last_seen_at``: UTC datetime of that first request of the day
- ``last_seen_day``: the Pacific day, "YYYY-MM-DD"
- ``active_days``: every Pacific day the producer was seen (added with $addToSet)

The write happens at most once per user per day: get_current_user already reads the user doc,
so it only has to compare ``last_seen_day`` with today. Days are Pacific (America/Los_Angeles)
so they match how the owner reads the dashboard, not UTC.
"""

from __future__ import annotations

import logging
from datetime import date, datetime, timedelta, timezone
from typing import Any, Iterable
from zoneinfo import ZoneInfo

PACIFIC = ZoneInfo("America/Los_Angeles")
SEEN_FIELDS = {"last_seen_day": 1}


def pacific_day(when: Any = None) -> str | None:
    """A datetime or ISO string as a Pacific "YYYY-MM-DD". Naive values are taken as UTC."""
    if when is None:
        when = datetime.now(timezone.utc)
    if isinstance(when, str):
        try:
            when = datetime.fromisoformat(when.replace("Z", "+00:00"))
        except ValueError:
            return None
    if not isinstance(when, datetime):
        return None
    if when.tzinfo is None:
        when = when.replace(tzinfo=timezone.utc)
    return when.astimezone(PACIFIC).date().isoformat()


def needs_update(user_doc: dict | None, today: str) -> bool:
    return bool(user_doc) and str(user_doc.get("last_seen_day") or "") != today


async def record_seen(db: Any, user_doc: dict | None, *, now: datetime | None = None) -> bool:
    """Save today's visit if it isn't saved yet. Never raises: tracking must not break a request."""
    if db is None or not user_doc or not user_doc.get("id"):
        return False
    now = now or datetime.now(timezone.utc)
    today = pacific_day(now)
    if not today or not needs_update(user_doc, today):
        return False
    try:
        await db.users.update_one(
            {"id": user_doc["id"], "last_seen_day": {"$ne": today}},
            {
                "$set": {"last_seen_at": now, "last_seen_day": today},
                "$addToSet": {"active_days": today},
            },
        )
        return True
    except Exception as exc:  # pragma: no cover - logged, never fatal
        logging.warning(f"last_seen update failed for {user_doc.get('id')}: {exc}")
        return False


def _day_list(today: str, days: int) -> list[str]:
    end = date.fromisoformat(today)
    return [(end - timedelta(days=offset)).isoformat() for offset in range(days - 1, -1, -1)]


def summarize(users: Iterable[dict], *, today: str, days: int = 14) -> dict[str, Any]:
    """Daily visitors split into new (signed up that Pacific day) and returning (signed up before).

    ``came_back`` covers producers who signed up in the window: how many were seen again on a
    later day than their sign-up day, and how many of those were seen 7 or more days later.
    """
    window = _day_list(today, days)
    first_day = window[0]
    rows = {day: {"day": day, "visitors": 0, "new": 0, "returning": 0} for day in window}
    tracked_since: str | None = None
    cohort = 0
    came_back = 0
    came_back_7d = 0
    for user in users:
        signup = pacific_day(user.get("created_at")) if user.get("created_at") else None
        seen = sorted({str(d) for d in (user.get("active_days") or []) if d})
        if seen and (tracked_since is None or seen[0] < tracked_since):
            tracked_since = seen[0]
        for day in seen:
            row = rows.get(day)
            if row is None:
                continue
            row["visitors"] += 1
            if signup == day:
                row["new"] += 1
            else:
                row["returning"] += 1
        if signup and first_day <= signup <= today:
            cohort += 1
            later = [d for d in seen if d > signup]
            if later:
                came_back += 1
            if any(date.fromisoformat(d) - date.fromisoformat(signup) >= timedelta(days=7) for d in later):
                came_back_7d += 1
    return {
        "days": days,
        "tracked_since": tracked_since,
        "trend": [rows[day] for day in window],
        "today": rows[today],
        "signups": cohort,
        "came_back": came_back,
        "came_back_7d": came_back_7d,
    }


async def build_visits_report(db: Any, *, now: datetime | None = None, days: int = 14) -> dict[str, Any]:
    today = pacific_day(now)
    window = _day_list(today, days)
    if db is None:
        return summarize([], today=today, days=days)
    since_dt = datetime.fromisoformat(window[0]).replace(tzinfo=PACIFIC).astimezone(timezone.utc)
    cursor = db.users.find(
        {
            "deleted": {"$ne": True},
            "$or": [
                {"active_days": {"$gte": window[0]}},
                {"created_at": {"$gte": since_dt}},
                {"created_at": {"$gte": since_dt.isoformat()}},
            ],
        },
        {"_id": 0, "id": 1, "created_at": 1, "active_days": 1},
    )
    users = await cursor.to_list(5000)
    return summarize(users, today=today, days=days)
