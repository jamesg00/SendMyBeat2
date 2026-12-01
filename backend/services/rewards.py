"""Free Plus rewards: launch week and the 7-day streak.

Neither touches Stripe. A reward sets `reward_plus_until` (an ISO time) on the user; while that is in
the future and the user's real plan is Free, get_user_subscription_status in server.py treats them
as Plus with daily credits (REWARD_DAILY_*). When the time passes they are simply Free again. A
paying user is never changed: their real plan always wins, and rewards aren't granted to them.

Launch week: the first LAUNCH_WEEK_SPOTS new accounts get LAUNCH_WEEK_DAYS of Plus when they sign
up. Spots are counted in `promotions` ({_id: "launch_week", granted: n}) with one conditional
update, so two signups can't both take the last spot. Each email can claim once (a doc in
`promotion_claims`), so deleting an account and signing up again doesn't give a second week.

Streak: a day counts when the user generates tags or uploads a video to YouTube (UTC days, the same
day the free credits reset on). Every STREAK_GOAL_DAYS in a row gives STREAK_REWARD_HOURS of Plus.
The streak lives on the user doc: `streak_days` and `streak_last_day`.
"""

from __future__ import annotations

import logging
import os
from datetime import date, datetime, timedelta, timezone
from typing import Any, Optional

from pymongo.errors import DuplicateKeyError

logger = logging.getLogger(__name__)


def _env_flag(name: str, default: str) -> bool:
    return os.environ.get(name, default).strip().lower() in {"1", "true", "yes"}


LAUNCH_WEEK_ENABLED = _env_flag("LAUNCH_WEEK_ENABLED", "true")
LAUNCH_WEEK_SPOTS = max(0, int(os.environ.get("LAUNCH_WEEK_SPOTS", "50")))
LAUNCH_WEEK_DAYS = max(1, int(os.environ.get("LAUNCH_WEEK_DAYS", "7")))

STREAK_REWARD_ENABLED = _env_flag("STREAK_REWARD_ENABLED", "true")
STREAK_GOAL_DAYS = max(2, int(os.environ.get("STREAK_GOAL_DAYS", "7")))
STREAK_REWARD_HOURS = max(1, int(os.environ.get("STREAK_REWARD_HOURS", "24")))

# What a reward Plus day allows. Daily, like the trial, so one week can't use up a month of Plus.
REWARD_DAILY_AI_CREDITS = max(1, int(os.environ.get("REWARD_DAILY_AI_CREDITS", "10")))
REWARD_DAILY_UPLOAD_CREDITS = max(0, int(os.environ.get("REWARD_DAILY_UPLOAD_CREDITS", "2")))

LAUNCH_WEEK = "launch_week"
STREAK = "streak"


def _now(now: Optional[datetime] = None) -> datetime:
    return now or datetime.now(timezone.utc)


def _parse_time(value: Any) -> Optional[datetime]:
    if not value:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        parsed = datetime.fromisoformat(str(value))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def active_reward(user_doc: dict, now: Optional[datetime] = None) -> Optional[dict]:
    """{"kind", "ends_at"} while a reward Plus is running, else None."""
    until = _parse_time((user_doc or {}).get("reward_plus_until"))
    if not until or until <= _now(now):
        return None
    return {"kind": user_doc.get("reward_plus_kind") or LAUNCH_WEEK, "ends_at": until.isoformat()}


def streak_state(user_doc: dict, now: Optional[datetime] = None) -> dict:
    """The streak as the apps show it: days in a row (0 once a day is missed), and whether today counts."""
    today = _now(now).date()
    last = str((user_doc or {}).get("streak_last_day") or "")
    days = int((user_doc or {}).get("streak_days") or 0)
    if last == today.isoformat():
        return {"days": days, "today": True}
    if last == (today - timedelta(days=1)).isoformat():
        return {"days": days, "today": False}
    return {"days": 0, "today": False}


async def grant_plus(db: Any, user_id: str, *, kind: str, duration: timedelta,
                     now: Optional[datetime] = None) -> Optional[str]:
    """Add `duration` of reward Plus, on top of any reward time left. Returns the new end time."""
    current = _now(now)
    doc = await db.users.find_one({"id": user_id}, {"_id": 0, "reward_plus_until": 1})
    if doc is None:
        return None
    start = max(current, _parse_time(doc.get("reward_plus_until")) or current)
    until = (start + duration).isoformat()
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"reward_plus_until": until, "reward_plus_kind": kind},
         "$push": {"reward_history": {"kind": kind, "granted_at": current.isoformat(), "until": until}}},
    )
    return until


async def launch_week_spots_left(db: Any) -> int:
    if not LAUNCH_WEEK_ENABLED:
        return 0
    doc = await db.promotions.find_one({"_id": LAUNCH_WEEK}) or {}
    return max(0, LAUNCH_WEEK_SPOTS - int(doc.get("granted") or 0))


async def maybe_grant_launch_week(db: Any, user_doc: dict, now: Optional[datetime] = None) -> Optional[str]:
    """Give a brand-new account its launch week if a spot is left. Returns the end time, or None.
    Never raises: a problem here must not stop the signup."""
    try:
        if not LAUNCH_WEEK_ENABLED or LAUNCH_WEEK_SPOTS <= 0 or not user_doc or not user_doc.get("id"):
            return None
        user_id = str(user_doc["id"])
        email = str(user_doc.get("email") or "").strip().lower()
        # One claim per email, across deleted accounts too.
        if email:
            try:
                await db.promotion_claims.insert_one({
                    "_id": f"{LAUNCH_WEEK}:{email}", "user_id": user_id, "claimed_at": _now(now).isoformat(),
                })
            except DuplicateKeyError:
                return None
        # One claim per account.
        marked = await db.users.update_one(
            {"id": user_id, "launch_week_granted_at": {"$exists": False}},
            {"$set": {"launch_week_granted_at": _now(now).isoformat()}},
        )
        if int(getattr(marked, "modified_count", 0) or 0) != 1:
            return None
        await db.promotions.update_one({"_id": LAUNCH_WEEK}, {"$setOnInsert": {"granted": 0}}, upsert=True)
        spot = await db.promotions.find_one_and_update(
            {"_id": LAUNCH_WEEK, "granted": {"$lt": LAUNCH_WEEK_SPOTS}},
            {"$inc": {"granted": 1}},
        )
        if not spot:
            # All spots taken: give the email back so the claim doesn't block anything later.
            await db.users.update_one({"id": user_id}, {"$unset": {"launch_week_granted_at": ""}})
            if email:
                await db.promotion_claims.delete_one({"_id": f"{LAUNCH_WEEK}:{email}"})
            return None
        return await grant_plus(db, user_id, kind=LAUNCH_WEEK, duration=timedelta(days=LAUNCH_WEEK_DAYS), now=now)
    except Exception as exc:
        logger.error(f"Launch week grant failed for user {(user_doc or {}).get('id')}: {exc}")
        return None


async def record_activity(db: Any, user_id: str, now: Optional[datetime] = None) -> Optional[int]:
    """Count today toward the user's streak. Returns the new streak length the first time today
    counts, else None (already counted today, a guest, or a database problem). Never raises."""
    try:
        if not user_id or str(user_id).startswith("guest:"):
            return None
        today: date = _now(now).date()
        doc = await db.users.find_one({"id": user_id}, {"_id": 0, "streak_days": 1, "streak_last_day": 1})
        if doc is None:
            return None
        last = doc.get("streak_last_day") or None
        if last == today.isoformat():
            return None
        days = int(doc.get("streak_days") or 0) + 1 if last == (today - timedelta(days=1)).isoformat() else 1
        # Only if nobody else counted today in the meantime (two uploads finishing together).
        result = await db.users.update_one(
            {"id": user_id, "streak_last_day": last},
            {"$set": {"streak_days": days, "streak_last_day": today.isoformat()}},
        )
        if int(getattr(result, "modified_count", 0) or 0) != 1:
            return None
        return days
    except Exception as exc:
        logger.error(f"Streak update failed for user {user_id}: {exc}")
        return None


def streak_reward_due(days: Optional[int]) -> bool:
    return bool(STREAK_REWARD_ENABLED and days and days % STREAK_GOAL_DAYS == 0)
