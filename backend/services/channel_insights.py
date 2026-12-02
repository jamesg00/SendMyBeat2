"""Channel analytics insight lists: each tip comes with what it means and an example.

The model returns every list item as {"point", "detail", "example"}: a short headline, a plain
explanation tied to the producer's own titles, and a concrete example or how to do it.

Older app builds read these lists as plain strings, so the string lists stay as they were (the
headlines) and the explained items go under insights["explained"], keyed by the same list name.
Clients that know about "explained" show the extra lines; older ones keep working unchanged.
"""

from __future__ import annotations

from typing import Any

# Every list on the report that a producer reads as a tip.
EXPLAINED_SECTIONS = (
    "immediate_actions",
    "what_works",
    "critical_issues",
    "seo_optimization",
    "content_strategy",
    "discoverability_tactics",
    "internet_money_lessons",
)

_MAX_ITEMS = 6
_MAX_POINT = 140
_MAX_DETAIL = 420
_MAX_EXAMPLE = 260


def _text(value: Any, limit: int) -> str:
    if not isinstance(value, str):
        return ""
    text = " ".join(value.split())
    return text[:limit].rstrip()


def explain_item(item: Any) -> dict[str, str] | None:
    """One tip as {"point", "detail", "example"}, from either the new object or an old string."""
    if isinstance(item, str):
        point = _text(item, _MAX_POINT)
        return {"point": point, "detail": "", "example": ""} if point else None
    if not isinstance(item, dict):
        return None
    point = _text(item.get("point") or item.get("title") or item.get("tip"), _MAX_POINT)
    detail = _text(item.get("detail") or item.get("why") or item.get("meaning"), _MAX_DETAIL)
    example = _text(item.get("example") or item.get("how"), _MAX_EXAMPLE)
    if not point:
        # A tip with no headline is still worth showing if it explains something.
        point, detail = (detail, "") if detail else (example, "")
        example = "" if point == example else example
    if not point:
        return None
    return {"point": point, "detail": detail, "example": example}


def explain_insights(insights: Any) -> dict:
    """Add insights["explained"] and keep each list as plain headline strings for older clients."""
    if not isinstance(insights, dict):
        return {}
    result = dict(insights)
    explained: dict[str, list[dict[str, str]]] = {}
    for section in EXPLAINED_SECTIONS:
        raw = result.get(section)
        if not isinstance(raw, list):
            continue
        items = [entry for entry in (explain_item(item) for item in raw) if entry][:_MAX_ITEMS]
        result[section] = [entry["point"] for entry in items]
        if any(entry["detail"] or entry["example"] for entry in items):
            explained[section] = items
    result["explained"] = explained
    return result
