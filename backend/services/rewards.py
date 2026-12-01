"""Free Plus rewards: launch week and the 7-day streak.

A reward sets `reward_plus_until` (an ISO time) on the user; while that is in
the future and the user's real plan is Free, get_user_subscription_status in server.py treats them
as Plus with daily credits (REWARD_DAILY_*). When the time passes they are simply Free again. A
paying user is never changed: their real plan always wins, and rewards aren't granted to them.

Stripe never bills for a reward. server.py also shows each running reward in Stripe as a trialing
subscription with no card (tagged free_reward=1) that Stripe cancels when the reward ends.

Launch week: the first LAUNCH_WEEK_SPOTS new accounts get LAUNCH_WEEK_DAYS of Plus when they sign
up. Spots are counted in `promotions` ({_id: "launch_week", granted: n}) with one conditional
update, so two signups can't both take the last spot. Each email can claim once (a doc in
`promotion_claims`), so deleting an account and signing up again doesn't give a second week.

Streak: a day counts when the user generates tags or uploads a video to YouTube (UTC days, the same
day the free credits reset on). Every STREAK_GOAL_DAYS in a row gives STREAK_REWARD_HOURS of Plus.
The streak lives on the user doc: `streak_days` and `streak_last_day`.

Gifts: an admin can give Plus or Pro for some days (the weekly beat battle prize) through the same
`reward_plus_until`. `reward_plan` says which plan ("plus", or "max" for Pro) and `reward_plus_kind`
says why ("beat_battle" or "admin"). Like the other rewards, a gift only shows for users on Free.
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

# A gifted Pro day (the beat battle prize) gets more room than a Plus one.
REWARD_PRO_DAILY_AI_CREDITS = max(1, int(os.environ.get("REWARD_PRO_DAILY_AI_CREDITS", "20")))
REWARD_PRO_DAILY_UPLOAD_CREDITS = max(0, int(os.environ.get("REWARD_PRO_DAILY_UPLOAD_CREDITS", "5")))

LAUNCH_WEEK = "launch_week"
STREAK = "streak"
# Given by an admin: a beat battle prize, or any other gift.
BEAT_BATTLE = "beat_battle"
ADMIN_GIFT = "admin"
KINDS = (LAUNCH_WEEK, STREAK, BEAT_BATTLE, ADMIN_GIFT)
# "max" is the plan the apps call Pro.
REWARD_PLANS = ("plus", "max")
MAX_GIFT_DAYS = 365


def reward_plan(user_doc: Optional[dict]) -> str:
    plan = str((user_doc or {}).get("reward_plan") or "plus").strip().lower()
    return plan if plan in REWARD_PLANS else "plus"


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
    """{"kind", "ends_at", "plan"} while a reward is running, else None. `plan` is "plus", or
    "max" (Pro) for a gifted Pro week."""
    until = _parse_time((user_doc or {}).get("reward_plus_until"))
    if not until or until <= _now(now):
        return None
    return {"kind": user_doc.get("reward_plus_kind") or LAUNCH_WEEK, "ends_at": until.isoformat(),
            "plan": reward_plan(user_doc)}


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
                     now: Optional[datetime] = None, plan: str = "plus") -> Optional[str]:
    """Add `duration` of reward Plus (or Pro, plan="max"), on top of any reward time left. Returns
    the new end time. While a gifted Pro is running, a Plus reward adds time and stays Pro."""
    current = _now(now)
    doc = await db.users.find_one(
        {"id": user_id}, {"_id": 0, "reward_plus_until": 1, "reward_plan": 1, "reward_plus_kind": 1}
    )
    if doc is None:
        return None
    running = active_reward(doc, current)
    if plan not in REWARD_PLANS:
        plan = "plus"
    keep_pro = bool(running and running["plan"] == "max" and plan == "plus")
    start = max(current, _parse_time(doc.get("reward_plus_until")) or current)
    until = (start + duration).isoformat()
    fields = {
        "reward_plus_until": until,
        # A streak day during a Pro prize week keeps the prize's plan and reason on the banner.
        "reward_plus_kind": running["kind"] if keep_pro else kind,
        "reward_plan": "max" if keep_pro else plan,
    }
    await db.users.update_one(
        {"id": user_id},
        {"$set": fields,
         "$push": {"reward_history": {"kind": kind, "plan": plan, "granted_at": current.isoformat(), "until": until}}},
    )
    return until


async def end_reward(db: Any, user_id: str, now: Optional[datetime] = None) -> None:
    """End any running reward now (an admin taking a gift back)."""
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"reward_plus_until": _now(now).isoformat()},
         "$push": {"reward_history": {"kind": "ended", "granted_at": _now(now).isoformat()}}},
    )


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
