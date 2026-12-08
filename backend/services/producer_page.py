"""Public producer pages: every producer's own shareable page at /producer/<name>, built from their
Spotlight profile, and, when they have a YouTube channel, its public numbers and a growth graph.

Pure helpers only; the route lives in server.py. Nothing private goes on the page: no email, no
Google account name, no verification application, no app usage counts.
"""
from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any, Optional
from urllib.parse import quote

HISTORY = "producer_channel_history"
HISTORY_DAYS = 90
UPLOADS_SHOWN = 10
HANDLE_MAX = 64

# Profile fields a visitor may see. Everything else on the profile stays off the page.
PUBLIC_PROFILE_FIELDS = (
    "user_id",
    "username",
    "avatar_url",
    "banner_url",
    "bio",
    "tags",
    "top_beat_url",
    "top_beat",
    "role_tag",
    "app_likes",
    "followers",
    "spotlight_tier",
    "spotlight_score",
    "current_streak",
    "longest_streak",
    "total_days_completed",
)


def page_path(username: str) -> str:
    return f"/producer/{quote((username or '').strip(), safe='')}"


def clean_handle(handle: str) -> str:
    """The name from the address, or '' when it can't be one."""
    value = (handle or "").strip()
    if not value or len(value) > HANDLE_MAX or any(ch in value for ch in "\x00/\\"):
        return ""
    return value


def case_insensitive_query(handle: str) -> dict:
    return {"$regex": f"^{re.escape(handle)}$", "$options": "i"}


def _https(url: Any) -> Optional[str]:
    raw = str(url or "").strip()
    return raw if re.match(r"^https://", raw, re.I) else None


def _iso(value: Any) -> Any:
    return value.isoformat() if isinstance(value, datetime) else value


def public_profile(profile: dict) -> dict:
    out = {key: profile.get(key) for key in PUBLIC_PROFILE_FIELDS}
    out["username"] = (out.get("username") or "producer").strip()
    out["bio"] = out.get("bio") or ""
    out["tags"] = list(out.get("tags") or [])
    out["social_links"] = {k: v for k, v in (profile.get("social_links") or {}).items() if _https(v)}
    top_beat = profile.get("top_beat") if isinstance(profile.get("top_beat"), dict) else None
    out["top_beat"] = {k: top_beat.get(k) for k in ("kind", "url", "title") if top_beat.get(k)} if top_beat else None
    out["verified"] = (profile.get("verification_status") == "approved") or profile.get("role_tag") in ("Verified", "Creator")
    for key in ("app_likes", "followers", "spotlight_score", "current_streak", "longest_streak", "total_days_completed"):
        out[key] = int(out.get(key) or 0)
    out["spotlight_tier"] = out.get("spotlight_tier") or "Bronze"
    return out


def channel_url(profile: dict) -> Optional[str]:
    link = _https((profile.get("social_links") or {}).get("youtube"))
    if link:
        return link
    channel_id = str(profile.get("youtube_channel_id") or "").strip()
    return f"https://www.youtube.com/channel/{channel_id}" if re.fullmatch(r"UC[\w-]{10,40}", channel_id) else None


def youtube_section(profile: dict, stats_payload: Optional[dict], history: list[dict]) -> Optional[dict]:
    """The channel card: public totals, recent uploads and the saved daily totals for the graph.
    None when the producer has no channel the stats could read."""
    stats_payload = stats_payload or {}
    channel = stats_payload.get("channel") or {}
    perf = channel.get("performance") or {}
    uploads_raw = stats_payload.get("channel_uploads") or stats_payload.get("channel_top_beats") or []
    uploads = []
    for item in uploads_raw[:UPLOADS_SHOWN]:
        url = _https(item.get("url"))
        if not url:
            continue
        uploads.append({
            "title": (item.get("title") or "Untitled")[:140],
            "url": url,
            "views": int(item.get("views") or 0),
            "likes": int(item.get("likes") or 0),
            "published_at": item.get("published_at"),
            "thumbnail": _https(item.get("thumbnail")),
        })
    if not perf and not uploads:
        return None
    return {
        "connected": bool(channel.get("connected")),
        "title": (perf.get("title") or "")[:100] or None,
        "url": channel_url(profile),
        "subscribers": int(perf.get("subscriber_count") or 0),
        "views": int(perf.get("total_views") or 0),
        "videos": int(perf.get("total_videos") or 0),
        "uploads": uploads,
        "history": clean_history(history),
    }


def clean_history(rows: list[dict]) -> list[dict]:
    out = []
    for row in sorted(rows or [], key=lambda r: str(r.get("day") or "")):
        day = str(row.get("day") or "")
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
            continue
        out.append({
            "day": day,
            "subscribers": int(row.get("subscribers") or 0),
            "views": int(row.get("views") or 0),
            "videos": int(row.get("videos") or 0),
        })
    return out[-HISTORY_DAYS:]


def snapshot(user_id: str, performance: dict, now: Optional[datetime] = None) -> Optional[dict]:
    """Today's totals for the growth graph, or None when there are no numbers to save."""
    if not user_id or not performance:
        return None
    if not any(performance.get(k) for k in ("subscriber_count", "total_views", "total_videos")):
        return None
    now = now or datetime.now(timezone.utc)
    return {
        "user_id": user_id,
        "day": now.strftime("%Y-%m-%d"),
        "subscribers": int(performance.get("subscriber_count") or 0),
        "views": int(performance.get("total_views") or 0),
        "videos": int(performance.get("total_videos") or 0),
        "updated_at": now,
    }


def spotlight_rank(spotlight_payload: Optional[dict], user_id: str) -> Optional[int]:
    for index, item in enumerate((spotlight_payload or {}).get("all_producers") or []):
        if (item or {}).get("user_id") == user_id:
            return index + 1
    return None


GENERIC_TOP_BEAT_TITLES = {"", "top beat"}


def _video_key(url: Any) -> str:
    """A YouTube video id, or the plain URL, so two links to the same video match."""
    raw = str(url or "").strip()
    m = re.search(r"(?:[?&]v=|youtu\.be/|/shorts/)([\w-]{11})", raw)
    return m.group(1) if m else raw.lower()


def fill_top_beat_title(card: dict, *beat_lists: list) -> dict:
    """Older saves kept the placeholder "Top beat" as the title. Use the real title from the
    channel's own beats when one of them is the same video."""
    top_beat = card.get("top_beat")
    if not top_beat or str(top_beat.get("title") or "").strip().lower() not in GENERIC_TOP_BEAT_TITLES:
        return card
    key = _video_key(top_beat.get("url"))
    for beats in beat_lists:
        for item in beats or []:
            title = str(item.get("title") or "").strip()
            if title and title.lower() != "untitled" and _video_key(item.get("url")) == key:
                card["top_beat"] = {**top_beat, "title": title[:140]}
                return card
    return card


def build_page(
    *,
    profile: dict,
    stats_payload: Optional[dict],
    history: list[dict],
    member_since: Any,
    rank: Optional[int],
    underground_slug: Optional[str] = None,
) -> dict:
    card = public_profile(profile)
    beats = []
    for item in ((stats_payload or {}).get("top_beats") or [])[:5]:
        url = _https(item.get("url"))
        if url:
            beats.append({"title": (item.get("title") or "")[:140], "url": url})
    youtube = youtube_section(profile, stats_payload, history)
    fill_top_beat_title(card, beats, (youtube or {}).get("uploads") or [])
    return {
        "profile": card,
        "page_path": page_path(card["username"]),
        "member_since": _iso(member_since),
        "rank": rank,
        "underground_path": f"/underground/{underground_slug}" if underground_slug else None,
        "top_beats": beats,
        "youtube": youtube,
    }
