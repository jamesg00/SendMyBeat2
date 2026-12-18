"""Admin growth metrics: daily active users, tag quality mix, and revenue funnel.

DAU is built from real product actions stored in Mongo (tag runs, successful uploads,
and the reward streak day), not from PostHog. Dates use UTC calendar days to match
streak_last_day / daily credit counters.

The funnel block answers: signups → uploaders → paid, so you can chase Plus/Pro revenue
instead of DAU alone.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

TAG_QUALITY_VALUES = ("good", "fair", "bad")
# Rough blend for planning: ~70% Plus ($5) / 30% Pro ($10) ⇒ ~$6.50 ARPU.
BLENDED_ARPU_USD = 6.5
PLUS_PRICE_USD = 5
PRO_PRICE_USD = 10


def utc_day(now: datetime | None = None) -> str:
    now = now or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    return now.astimezone(timezone.utc).date().isoformat()


def day_start_iso(day: str) -> str:
    return f"{day}T00:00:00"


def next_day(day: str) -> str:
    stamp = datetime.fromisoformat(day).date()
    return (stamp + timedelta(days=1)).isoformat()


def _created_at_range(day: str) -> dict[str, str]:
    return {"$gte": day_start_iso(day), "$lt": day_start_iso(next_day(day))}


async def distinct_tag_users(db: Any, day: str) -> set[str]:
    if db is None:
        return set()
    users = await db.tag_generations.distinct("user_id", {"created_at": _created_at_range(day)})
    return {str(u) for u in users if u}


async def distinct_upload_users(db: Any, day: str) -> set[str]:
    if db is None:
        return set()
    query = {
        "type": "youtube_upload",
        "status": "succeeded",
        "$or": [
            {"completed_at": _created_at_range(day)},
            {"updated_at": _created_at_range(day)},
            {"created_at": _created_at_range(day)},
        ],
    }
    users = await db.upload_jobs.distinct("user_id", query)
    return {str(u) for u in users if u}


async def distinct_streak_users(db: Any, day: str) -> set[str]:
    if db is None:
        return set()
    users = await db.users.distinct(
        "id",
        {"streak_last_day": day, "deleted": {"$ne": True}},
    )
    return {str(u) for u in users if u}


async def day_activity(db: Any, day: str) -> dict[str, Any]:
    tag_users = await distinct_tag_users(db, day)
    upload_users = await distinct_upload_users(db, day)
    streak_users = await distinct_streak_users(db, day)
    active = tag_users | upload_users | streak_users
    tag_runs = 0
    uploads = 0
    if db is not None:
        tag_runs = await db.tag_generations.count_documents({"created_at": _created_at_range(day)})
        uploads = await db.upload_jobs.count_documents(
            {
                "type": "youtube_upload",
                "status": "succeeded",
                "$or": [
                    {"completed_at": _created_at_range(day)},
                    {"updated_at": _created_at_range(day)},
                    {"created_at": _created_at_range(day)},
                ],
            }
        )
    return {
        "day": day,
        "dau": len(active),
        "tag_users": len(tag_users),
        "upload_users": len(upload_users),
        "streak_users": len(streak_users),
        "tag_runs": int(tag_runs or 0),
        "uploads": int(uploads or 0),
    }


async def quality_counts(db: Any, *, since_day: str) -> dict[str, int]:
    counts = {key: 0 for key in TAG_QUALITY_VALUES}
    if db is None:
        return counts
    cursor = db.tag_generations.aggregate(
        [
            {
                "$match": {
                    "quality_rating": {"$in": list(TAG_QUALITY_VALUES)},
                    "created_at": {"$gte": day_start_iso(since_day)},
                }
            },
            {"$group": {"_id": "$quality_rating", "count": {"$sum": 1}}},
        ]
    )
    async for row in cursor:
        key = str(row.get("_id") or "")
        if key in counts:
            counts[key] = int(row.get("count") or 0)
    return counts


async def recent_quality_ratings(db: Any, *, limit: int = 25) -> list[dict[str, Any]]:
    if db is None:
        return []
    docs = await db.tag_generations.find(
        {"quality_rating": {"$in": list(TAG_QUALITY_VALUES)}},
        {
            "_id": 0,
            "id": 1,
            "user_id": 1,
            "query": 1,
            "quality_rating": 1,
            "quality_rated_at": 1,
            "created_at": 1,
            "feedback_summary": 1,
        },
    ).sort("quality_rated_at", -1).limit(limit).to_list(limit)
    return docs


def _pct(part: int, whole: int) -> float:
    if whole <= 0:
        return 0.0
    return round(100.0 * part / whole, 1)


async def funnel_window(db: Any, *, since_day: str, days: int) -> dict[str, Any]:
    """Signups → uploaders → first-time uploaders → paid, for a trailing window ending today."""
    empty = {
        "days": days,
        "since_day": since_day,
        "signups": 0,
        "uploaders": 0,
        "first_uploaders": 0,
        "paid": 0,
        "plus": 0,
        "pro": 0,
        "signup_to_upload_pct": 0.0,
        "uploader_to_paid_pct": 0.0,
        "est_mrr_usd": 0.0,
        "payers_for_5k_mrr": max(1, int(round(5000 / BLENDED_ARPU_USD))),
        "payers_for_25k_mrr": max(1, int(round(25000 / BLENDED_ARPU_USD))),
    }
    if db is None:
        return empty

    since = day_start_iso(since_day)
    since_dt = datetime.fromisoformat(since_day).replace(tzinfo=timezone.utc)
    # users.created_at is usually a datetime; tag/upload jobs often store ISO strings.
    signups = await db.users.count_documents(
        {
            "deleted": {"$ne": True},
            "$or": [
                {"created_at": {"$gte": since_dt}},
                {"created_at": {"$gte": since}},
            ],
        }
    )

    upload_query = {
        "type": "youtube_upload",
        "status": "succeeded",
        "$or": [
            {"completed_at": {"$gte": since}},
            {"updated_at": {"$gte": since}},
            {"created_at": {"$gte": since}},
        ],
    }
    uploaders = len(
        {
            str(u)
            for u in await db.upload_jobs.distinct("user_id", upload_query)
            if u
        }
    )

    first_uploaders = 0
    cursor = db.upload_jobs.aggregate(
        [
            {"$match": {"type": "youtube_upload", "status": "succeeded"}},
            {
                "$project": {
                    "user_id": 1,
                    "when": {
                        "$ifNull": [
                            "$completed_at",
                            {"$ifNull": ["$updated_at", "$created_at"]},
                        ]
                    },
                }
            },
            {"$match": {"when": {"$type": "string"}}},
            {"$group": {"_id": "$user_id", "first": {"$min": "$when"}}},
            {"$match": {"first": {"$gte": since}}},
            {"$count": "n"},
        ]
    )
    async for row in cursor:
        first_uploaders = int(row.get("n") or 0)

    plus = await db.users.count_documents(
        {
            "deleted": {"$ne": True},
            "subscription_plan": {"$in": ["plus", "pro"]},
            "subscription_status": {"$in": ["active", "trialing", "past_due"]},
        }
    )
    pro = await db.users.count_documents(
        {
            "deleted": {"$ne": True},
            "subscription_plan": "max",
            "subscription_status": {"$in": ["active", "trialing", "past_due"]},
        }
    )
    paid = int(plus) + int(pro)
    est_mrr = round(float(plus) * PLUS_PRICE_USD + float(pro) * PRO_PRICE_USD, 2)

    return {
        "days": days,
        "since_day": since_day,
        "signups": int(signups or 0),
        "uploaders": int(uploaders or 0),
        "first_uploaders": int(first_uploaders or 0),
        "paid": paid,
        "plus": int(plus or 0),
        "pro": int(pro or 0),
        "signup_to_upload_pct": _pct(int(uploaders or 0), int(signups or 0)),
        "uploader_to_paid_pct": _pct(paid, int(uploaders or 0)),
        "est_mrr_usd": est_mrr,
        "payers_for_5k_mrr": max(1, int(round(5000 / BLENDED_ARPU_USD))),
        "payers_for_25k_mrr": max(1, int(round(25000 / BLENDED_ARPU_USD))),
    }


def improvement_suggestions(
    *,
    today: dict[str, Any],
    week_ago: dict[str, Any] | None,
    quality: dict[str, int],
    recent: list[dict[str, Any]],
    funnel_7d: dict[str, Any] | None = None,
) -> list[str]:
    tips: list[str] = []
    dau = int(today.get("dau") or 0)
    tag_runs = int(today.get("tag_runs") or 0)
    uploads = int(today.get("uploads") or 0)
    good = int(quality.get("good") or 0)
    fair = int(quality.get("fair") or 0)
    bad = int(quality.get("bad") or 0)
    rated = good + fair + bad

    if funnel_7d:
        signups = int(funnel_7d.get("signups") or 0)
        uploaders = int(funnel_7d.get("uploaders") or 0)
        paid = int(funnel_7d.get("paid") or 0)
        need_5k = int(funnel_7d.get("payers_for_5k_mrr") or 770)
        if signups >= 10 and uploaders == 0:
            tips.append(
                f"{signups} signups in 7 days and no uploaders yet. Push free-tag users into Upload Studio on the same session."
            )
        elif signups >= 10 and _pct(uploaders, signups) < 15:
            tips.append(
                f"Only {funnel_7d.get('signup_to_upload_pct')}% of new signups uploaded in 7 days. "
                "Offer Plus after the first successful upload, not only on the landing page."
            )
        if uploaders >= 10 and paid == 0:
            tips.append(
                f"{uploaders} people uploaded in 7 days and none are on Plus/Pro. "
                "Trigger the upgrade prompt right after the first YouTube publish."
            )
        elif paid > 0 and paid < need_5k:
            tips.append(
                f"About {paid} paying now (~${funnel_7d.get('est_mrr_usd')} MRR). "
                f"Need ~{need_5k} payers for $5k/mo at a $5/$10 mix — grow weekly uploaders first."
            )

    if week_ago:
        prior = int(week_ago.get("dau") or 0)
        if prior > 0 and dau < prior * 0.8:
            tips.append(
                f"DAU is down vs the same weekday last week ({dau} vs {prior}). "
                "Check invite/retention loops and whether tag or upload errors spiked."
            )
        elif prior > 0 and dau > prior * 1.2:
            tips.append(
                f"DAU is up vs last week ({dau} vs {prior}). Double down on whatever drove the spike "
                "(launch week, content, or a feature people finished)."
            )

    if dau == 0:
        tips.append("No signed-in activity today yet. A lightweight daily nudge (streak / “generate tags”) can pull quiet accounts back.")
    elif tag_runs and uploads == 0:
        tips.append("People are generating tags but not uploading. Shorten the path from tag results to Upload Studio.")
    elif uploads and tag_runs == 0:
        tips.append("Uploads are happening without fresh tag runs. Surface recent tag history inside Upload Studio.")

    if rated >= 8:
        bad_share = bad / rated
        fair_share = fair / rated
        if bad_share >= 0.25:
            tips.append(
                f"{bad} of {rated} recent tag ratings are Bad. Review the worst queries on this page and tighten artist grounding."
            )
        elif fair_share + bad_share >= 0.55:
            tips.append(
                "More than half of recent ratings are Fair/Bad. Ask raters what was missing (artist fit vs filler “type beat” tags)."
            )
        elif good / rated >= 0.7:
            tips.append("Tag quality ratings look strong. Keep collecting ratings so scoring can lean on proven keepers.")

    high_remove = [
        row for row in recent
        if int((row.get("feedback_summary") or {}).get("removed_count") or 0) >= 8
        and str(row.get("quality_rating") or "") in {"fair", "bad"}
    ]
    if high_remove:
        tips.append(
            f"{len(high_remove)} recent Fair/Bad runs also had many tags removed. "
            "Use those queries as regression cases for the tag mixer."
        )

    if not tips:
        tips.append("Keep asking for Good/Fair/Bad after every tag run — ratings are the cheapest quality signal you have.")
    return tips[:6]


async def build_growth_report(db: Any, *, now: datetime | None = None) -> dict[str, Any]:
    now = now or datetime.now(timezone.utc)
    today = utc_day(now)
    yesterday = (datetime.fromisoformat(today).date() - timedelta(days=1)).isoformat()
    week_ago = (datetime.fromisoformat(today).date() - timedelta(days=7)).isoformat()
    since_7 = (datetime.fromisoformat(today).date() - timedelta(days=6)).isoformat()
    since_28 = (datetime.fromisoformat(today).date() - timedelta(days=27)).isoformat()

    today_stats = await day_activity(db, today)
    yesterday_stats = await day_activity(db, yesterday)
    week_ago_stats = await day_activity(db, week_ago)
    quality_7 = await quality_counts(db, since_day=since_7)
    quality_28 = await quality_counts(db, since_day=since_28)
    recent = await recent_quality_ratings(db, limit=25)
    funnel_7d = await funnel_window(db, since_day=since_7, days=7)
    funnel_28d = await funnel_window(db, since_day=since_28, days=28)

    trend = []
    for offset in range(6, -1, -1):
        day = (datetime.fromisoformat(today).date() - timedelta(days=offset)).isoformat()
        trend.append(await day_activity(db, day))

    return {
        "as_of": now.astimezone(timezone.utc).isoformat(),
        "today": today_stats,
        "yesterday": yesterday_stats,
        "week_ago": week_ago_stats,
        "trend_7d": trend,
        "quality_7d": quality_7,
        "quality_28d": quality_28,
        "recent_ratings": recent,
        "funnel_7d": funnel_7d,
        "funnel_28d": funnel_28d,
        "suggestions": improvement_suggestions(
            today=today_stats,
            week_ago=week_ago_stats,
            quality=quality_7,
            recent=recent,
            funnel_7d=funnel_7d,
        ),
    }
