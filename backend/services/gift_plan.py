"""Time-limited Pro gifts: free Pro for a few days (for example a week as an apology), ending by itself.

A gift sets these fields on the user doc:
    gift_plan             "max" (the plan the apps call Pro; "pro" is read as the same)
    gift_plan_expires_at  ISO time in UTC when the gift ends
    gift_plan_reason      why it was given (free text, optional)
    gift_plan_granted_at  ISO time in UTC when it was last granted or extended
    gift_plan_granted_by  the admin's user id

get_user_subscription_status in server.py reads them at request time: while now is before
gift_plan_expires_at the user is treated as Pro, and afterwards they are on their real plan again.
Nothing has to run when it ends, and nothing here ever writes subscription_plan,
subscription_status or any Stripe field, so billing, webhooks and the Stripe sync never see a gift.

- A paying Pro user is unaffected (they already have Pro).
- A paying Plus user gets Pro features and Pro's monthly credits while the gift runs.
- A free user gets Pro features with the gifted Pro daily credits (like the beat battle prize).

This module has no database driver or web framework imports, so its logic can be tested alone.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Iterable, Optional

# "max" is the internal name of Pro. A stored "pro" means the same thing for gifts (but note that a
# legacy subscription_plan of "pro" means Plus; gifts never touch that field).
GIFT_PLAN = "max"
_GIFT_PLAN_ALIASES = {"max": GIFT_PLAN, "pro": GIFT_PLAN}
DEFAULT_GIFT_DAYS = 7
MAX_GIFT_DAYS = 31
MAX_GIFT_USERS_PER_REQUEST = 200

_PLAN_RANK = {"free": 0, "plus": 1, "max": 2}


def _now(now: Optional[datetime] = None) -> datetime:
    return now or datetime.now(timezone.utc)


def parse_time(value: Any) -> Optional[datetime]:
    if not value:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        parsed = datetime.fromisoformat(str(value))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def active_gift(user_doc: Optional[dict], now: Optional[datetime] = None) -> Optional[dict]:
    """{"plan", "expires_at", "reason", "granted_at"} while a gift is running, else None."""
    doc = user_doc or {}
    plan = _GIFT_PLAN_ALIASES.get(str(doc.get("gift_plan") or "").strip().lower())
    expires = parse_time(doc.get("gift_plan_expires_at"))
    if not plan or not expires or expires <= _now(now):
        return None
    return {
        "plan": plan,
        "expires_at": expires.isoformat(),
        "reason": doc.get("gift_plan_reason") or None,
        "granted_at": doc.get("gift_plan_granted_at") or None,
    }


def effective_plan(real_plan: str, user_doc: Optional[dict], now: Optional[datetime] = None) -> str:
    """The plan to use for features and credits: the gift's plan while it runs, if it is higher
    than the real (paid) plan; otherwise the real plan."""
    gift = active_gift(user_doc, now)
    if gift and _PLAN_RANK.get(gift["plan"], 0) > _PLAN_RANK.get(real_plan, 0):
        return gift["plan"]
    return real_plan


def gift_expiry(user_doc: Optional[dict], days: int, now: Optional[datetime] = None) -> datetime:
    """When a new gift of `days` should end: now + days, but never earlier than a gift that is
    already running (an existing longer gift is kept, not shortened)."""
    current = _now(now)
    proposed = current + timedelta(days=days)
    running = active_gift(user_doc, current)
    if running:
        existing = parse_time(running["expires_at"])
        if existing and existing > proposed:
            return existing
    return proposed


def clean_user_ids(user_ids: Iterable[Any]) -> list[str]:
    """Strip, drop blanks and duplicates, keep order."""
    seen: set[str] = set()
    out: list[str] = []
    for raw in user_ids or []:
        uid = str(raw or "").strip()
        if uid and uid not in seen:
            seen.add(uid)
            out.append(uid)
    return out


async def grant_gift(db: Any, user_id: str, *, days: int, reason: str = "", granted_by: str = "",
                     now: Optional[datetime] = None) -> dict:
    """Give `user_id` Pro until now + days (or keep a longer running gift). Returns a result row
    for the admin: {"user_id", "status", ...}. Only gift_* fields are written."""
    current = _now(now)
    doc = await db.users.find_one(
        {"id": user_id, "deleted": {"$ne": True}},
        {"_id": 0, "id": 1, "username": 1, "gift_plan": 1, "gift_plan_expires_at": 1},
    )
    if not doc:
        return {"user_id": user_id, "status": "not_found"}
    previous = active_gift(doc, current)
    expires = gift_expiry(doc, days, current)
    kept_longer = bool(previous and parse_time(previous["expires_at"]) == expires)
    fields = {
        "gift_plan": GIFT_PLAN,
        "gift_plan_expires_at": expires.isoformat(),
        "gift_plan_granted_at": current.isoformat(),
        "gift_plan_granted_by": granted_by or None,
    }
    if reason:
        fields["gift_plan_reason"] = reason
    await db.users.update_one(
        {"id": user_id},
        {"$set": fields,
         "$push": {"gift_plan_history": {
             "plan": GIFT_PLAN, "days": days, "reason": reason or None, "granted_by": granted_by or None,
             "granted_at": current.isoformat(), "expires_at": expires.isoformat(),
         }}},
    )
    return {
        "user_id": user_id,
        "username": doc.get("username"),
        "status": "kept_longer_gift" if kept_longer else ("extended" if previous else "granted"),
        "gift_plan": GIFT_PLAN,
        "gift_expires_at": expires.isoformat(),
    }
