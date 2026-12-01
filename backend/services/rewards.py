"""Free plan time: gifted plans, the launch week and the 7-day streak reward.

A gifted ("comp") plan is two fields on the user doc: `comp_plan` ("plus" or "max", which the app
calls Pro) and `comp_until` (an ISO datetime). While `comp_until` is in the future the account gets
that plan's credits and features with no Stripe subscription behind it. `comp_source` says where it
came from ("launch_week", "streak", "beat_battle" or "admin"). A real Stripe plan always counts too:
whichever of the two is higher wins, so a gift never takes anything away from a paying member.

Launch week: the first LAUNCH_WEEK_SLOTS accounts made after this ships get LAUNCH_WEEK_DAYS of
Plus. The count is one conditional update on a counter doc, so two signups at once can't both take
the last spot.

Streak: a "use day" is a UTC day on which the account generated tags or finished a YouTube upload.
Every STREAK_REWARD_EVERY days in a row (7, 14, 21, ...) adds STREAK_REWARD_DAYS of Plus, for people
who don't pay. Days are UTC, the same day the free credits reset on.

These helpers only build field updates; server.py does the reads and writes.
"""

from __future__ import annotations

import os
from datetime import date, datetime, timedelta, timezone
from typing import Any, Optional

COMP_PLANS = ("plus", "max")
COMP_SOURCES = ("launch_week", "streak", "beat_battle", "admin")
PLAN_RANK = {"free": 0, "plus": 1, "max": 2}


def _env_flag(name: str, default: str) -> bool:
    return os.environ.get(name, default).strip().lower() in {"1", "true", "yes", "on"}


LAUNCH_WEEK_ENABLED = _env_flag("LAUNCH_WEEK_ENABLED", "true")
LAUNCH_WEEK_SLOTS = max(0, int(os.environ.get("LAUNCH_WEEK_SLOTS", "50")))
LAUNCH_WEEK_DAYS = max(1, int(os.environ.get("LAUNCH_WEEK_DAYS", "7")))
LAUNCH_WEEK_COUNTER_ID = "launch_week"

STREAK_REWARD_ENABLED = _env_flag("STREAK_REWARD_ENABLED", "true")
STREAK_REWARD_EVERY = max(2, int(os.environ.get("STREAK_REWARD_EVERY", "7")))
STREAK_REWARD_DAYS = max(1, int(os.environ.get("STREAK_REWARD_DAYS", "1")))

MAX_GRANT_DAYS = 365


def _now(now: Optional[datetime] = None) -> datetime:
    return now or datetime.now(timezone.utc)


def parse_utc(value: Any) -> Optional[datetime]:
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    if not isinstance(value, datetime):
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def active_comp_plan(user_doc: Optional[dict], now: Optional[datetime] = None) -> Optional[str]:
    """The gifted plan, if the account has one that hasn't ended."""
    if not user_doc:
        return None
    plan = str(user_doc.get("comp_plan") or "").strip().lower()
    if plan not in COMP_PLANS:
        return None
    until = parse_utc(user_doc.get("comp_until"))
    if not until or until <= _now(now):
        return None
    return plan


def better_plan(a: str, b: str) -> str:
    return a if PLAN_RANK.get(a, 0) >= PLAN_RANK.get(b, 0) else b


def grant_fields(user_doc: Optional[dict], plan: str, days: int, source: str, now: Optional[datetime] = None) -> dict:
    """Fields that add `days` of `plan` on top of any gift still running.

    Time stacks (a streak day during the launch week makes it 8 days). When the running gift is a
    higher plan than the new one, the account keeps the higher plan for the whole stretch.
    """
    if plan not in COMP_PLANS:
        raise ValueError(f"unknown plan {plan!r}")
    days = int(days)
    if not 1 <= days <= MAX_GRANT_DAYS:
        raise ValueError("days must be between 1 and 365")
    current = _now(now)
    running = active_comp_plan(user_doc, current)
    start = parse_utc((user_doc or {}).get("comp_until")) if running else None
    start = start if start and start > current else current
    keep_plan = better_plan(running, plan) if running else plan
    return {
        "comp_plan": keep_plan,
        "comp_until": (start + timedelta(days=days)).isoformat(),
        "comp_source": source if source in COMP_SOURCES else "admin",
        "comp_granted_at": current.isoformat(),
    }


def clear_fields() -> dict:
    return {"comp_plan": None, "comp_until": None, "comp_source": None}


def _as_date(value: Any) -> Optional[date]:
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    if isinstance(value, str) and value:
        try:
            return date.fromisoformat(value[:10])
        except ValueError:
            return None
    return None


def next_streak(user_doc: Optional[dict], today: date) -> Optional[dict]:
    """The streak after a use on `today`, or None when today already counted.

    Returns {"days": n, "last_day": "YYYY-MM-DD", "reward_due": bool}.
    """
    last = _as_date((user_doc or {}).get("use_streak_last_day"))
    days = int((user_doc or {}).get("use_streak_days") or 0)
    if last == today:
        return None
    days = days + 1 if last == today - timedelta(days=1) else 1
    return {
        "days": days,
        "last_day": today.isoformat(),
        "reward_due": days % STREAK_REWARD_EVERY == 0,
    }


def streak_summary(user_doc: Optional[dict], today: date, eligible: bool) -> dict:
    """What the app shows: the live streak (0 once a day was missed) and days to the next reward."""
    last = _as_date((user_doc or {}).get("use_streak_last_day"))
    days = int((user_doc or {}).get("use_streak_days") or 0)
    if not last or last < today - timedelta(days=1):
        days = 0
    into_cycle = days % STREAK_REWARD_EVERY
    return {
        "days": days,
        "last_day": last.isoformat() if last else None,
        "next_reward_in": STREAK_REWARD_EVERY - into_cycle,
        "reward_every": STREAK_REWARD_EVERY,
        "rewards_earned": int((user_doc or {}).get("streak_rewards_earned") or 0),
        "eligible": bool(eligible and STREAK_REWARD_ENABLED),
    }
