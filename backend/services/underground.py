"""Underground producers: profiles the admin makes for producers he found, shown at the top of
Spotlight with a verified check. A producer claims theirs from their own account; the admin
approves the claim, and from then on the profile shows that account's own Spotlight profile.

Pure helpers only; the routes live in server.py.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

PROFILES = "underground_profiles"
CLAIMS = "underground_claims"

# Fields the admin sets on an unclaimed profile, and that a claim copies into the producer's own profile.
PROFILE_FIELDS = ("username", "avatar_url", "banner_url", "bio", "social_links", "tags", "top_beat_url", "samples")
# Once claimed, the producer edits their profile; the admin only places it.
CLAIMED_ADMIN_FIELDS = {"hidden", "position"}
CLAIM_STATUSES = {"pending", "approved", "rejected"}


def share_path(slug: str) -> str:
    return f"/underground/{slug}"


def sort_key(doc: dict) -> tuple:
    created = doc.get("created_at")
    stamp = created.timestamp() if isinstance(created, datetime) else 0
    return (int(doc.get("position") or 0), -stamp)


def _iso(value: Any) -> Any:
    return value.isoformat() if isinstance(value, datetime) else value


def card(doc: dict, owner_profile: Optional[dict] = None) -> dict:
    """The public card, shaped like a Spotlight ProducerProfile. With the claimed owner's own
    profile, their live picture, bio, links and top beat show instead of what the admin entered."""
    source = owner_profile if owner_profile else doc
    claimed = bool(owner_profile)
    slug = doc.get("slug") or ""
    top_beat = source.get("top_beat") if claimed else None
    top_beat_url = (top_beat or {}).get("url") or source.get("top_beat_url") or None
    return {
        "user_id": doc["claimed_by"] if claimed else f"underground:{doc.get('id')}",
        "username": (source.get("username") or doc.get("username") or "producer").strip(),
        "avatar_url": source.get("avatar_url") or None,
        "banner_url": source.get("banner_url") or None,
        "bio": source.get("bio") or "",
        "social_links": {k: v for k, v in (source.get("social_links") or {}).items() if v},
        "tags": list(source.get("tags") or []),
        "top_beat_url": top_beat_url,
        "top_beat": top_beat,
        "samples": list(doc.get("samples") or []),
        "likes": int(source.get("likes") or 0) if claimed else 0,
        "app_likes": int(source.get("app_likes") or 0) if claimed else 0,
        "followers": int(source.get("followers") or 0) if claimed else 0,
        "verification_status": "approved",
        "role_tag": "Underground",
        "spotlight_eligible": True,
        "underground": True,
        "underground_id": doc.get("id"),
        "underground_slug": slug,
        "claimed": claimed,
        "share_path": share_path(slug),
        "created_at": doc.get("created_at"),
        "updated_at": source.get("updated_at") or doc.get("updated_at"),
    }


def admin_view(doc: dict, *, claimed_by_username: Optional[str], pending_claims: int) -> dict:
    out = {key: doc.get(key) for key in PROFILE_FIELDS}
    out.update({
        "id": doc.get("id"),
        "slug": doc.get("slug"),
        "social_links": doc.get("social_links") or {},
        "tags": doc.get("tags") or [],
        "samples": doc.get("samples") or [],
        "hidden": bool(doc.get("hidden")),
        "position": int(doc.get("position") or 0),
        "claimed": bool(doc.get("claimed_by")),
        "claimed_by": doc.get("claimed_by"),
        "claimed_by_username": claimed_by_username,
        "claimed_at": _iso(doc.get("claimed_at")),
        "pending_claims": pending_claims,
        "created_at": _iso(doc.get("created_at")),
        "updated_at": _iso(doc.get("updated_at")),
        "share_path": share_path(doc.get("slug") or ""),
    })
    return out


def public_claim(claim: Optional[dict]) -> Optional[dict]:
    if not claim:
        return None
    return {
        "id": claim.get("id"),
        "status": claim.get("status"),
        "note": claim.get("note"),
        "created_at": _iso(claim.get("created_at")),
    }


def admin_claim(claim: dict, *, profile: Optional[dict], user: Optional[dict]) -> dict:
    profile = profile or {}
    user = user or {}
    return {
        "id": claim.get("id"),
        "profile_id": claim.get("profile_id"),
        "slug": profile.get("slug") or claim.get("slug"),
        "profile_username": profile.get("username"),
        "profile_avatar_url": profile.get("avatar_url"),
        "user_id": claim.get("user_id"),
        "username": user.get("username") or claim.get("username"),
        "email": user.get("email"),
        "proof_url": claim.get("proof_url"),
        "message": claim.get("message"),
        "status": claim.get("status"),
        "note": claim.get("note"),
        "created_at": _iso(claim.get("created_at")),
        "reviewed_at": _iso(claim.get("reviewed_at")),
    }


def _is_blank_avatar(url: Optional[str]) -> bool:
    raw = (url or "").strip().lower()
    return not raw or raw.startswith("data:image/svg+xml") or "dicebear.com" in raw


def claim_profile_updates(doc: dict, profile: Optional[dict]) -> dict:
    """What approving a claim copies into the producer's own Spotlight profile: the admin's picture,
    banner, bio, tags and top beat where theirs are empty, and any social links they haven't set."""
    profile = profile or {}
    updates: dict[str, Any] = {}
    if doc.get("avatar_url") and _is_blank_avatar(profile.get("avatar_url")):
        updates["avatar_url"] = doc["avatar_url"]
    for key in ("banner_url", "bio"):
        if doc.get(key) and not (profile.get(key) or "").strip():
            updates[key] = doc[key]
    if doc.get("tags") and not profile.get("tags"):
        updates["tags"] = list(doc["tags"])
    theirs = {k: v for k, v in (profile.get("social_links") or {}).items() if v}
    merged = {**{k: v for k, v in (doc.get("social_links") or {}).items() if v}, **theirs}
    if merged != theirs:
        updates["social_links"] = merged
    return updates


def needs_top_beat(doc: dict, profile: Optional[dict]) -> Optional[str]:
    """The admin's top beat link, when the producer has none of their own."""
    profile = profile or {}
    has_own = ((profile.get("top_beat") or {}).get("url") or profile.get("top_beat_url") or "").strip()
    url = (doc.get("top_beat_url") or "").strip()
    return url if url and not has_own else None
