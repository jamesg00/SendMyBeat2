"""Tag scoring: search demand from YouTube autocomplete, competition from a few YouTube searches,
and relevance to the query, combined into one 0-100 score per tag."""

from __future__ import annotations

import asyncio
import logging
import math
import os
import re
from datetime import datetime, timezone
from statistics import median
from typing import Any, Callable

from . import tag_mix, tag_outcomes, youtube_quota

logger = logging.getLogger(__name__)

TAG_MIN_PUBLISH_SCORE = int(os.environ.get("TAG_MIN_PUBLISH_SCORE", "58"))
TAG_METRICS_MAX_LOOKUPS = int(os.environ.get("TAG_METRICS_MAX_LOOKUPS", "40"))
TAG_METRICS_CACHE_TTL_SECONDS = int(os.environ.get("TAG_METRICS_CACHE_TTL_SECONDS", str(14 * 24 * 3600)))
# Searches stand in their own daily bucket (a call count), so a run's budget is counted in calls.
# TAG_QUOTA_BUDGET_UNITS is the older setting in 100-unit charges and still works if it's set.
YOUTUBE_SEARCH_COST = 100
TAG_QUOTA_BUDGET_UNITS = int(os.environ.get("TAG_QUOTA_BUDGET_UNITS", "300"))
# YouTube searches one tag run may make, the artist lookup included.
TAG_SEARCH_CALL_BUDGET = int(
    os.environ.get("TAG_SEARCH_CALL_BUDGET", str(max(0, TAG_QUOTA_BUDGET_UNITS // YOUTUBE_SEARCH_COST)))
)
# One search.list call.
SEARCH_CALL = 1
# Competition for tags we never searched: neither rewarded nor ruled out.
UNKNOWN_COMPETITION = 50.0
# Demand for tags autocomplete couldn't tell us about (same value as tag_autocomplete.UNKNOWN_DEMAND).
UNKNOWN_DEMAND = 45.0
TAG_SCORE_DEMAND_WEIGHT = float(os.environ.get("TAG_SCORE_DEMAND_WEIGHT", "0.45"))
TAG_SCORE_COMPETITION_WEIGHT = float(os.environ.get("TAG_SCORE_COMPETITION_WEIGHT", "0.25"))
TAG_SCORE_RELEVANCE_WEIGHT = float(os.environ.get("TAG_SCORE_RELEVANCE_WEIGHT", "0.30"))
TAG_MIN_PACK_SIZE = int(os.environ.get("TAG_MIN_PACK_SIZE", "15"))
TAG_RELAXED_SCORE_DELTA = int(os.environ.get("TAG_RELAXED_SCORE_DELTA", "5"))
TAG_MAX_PUBLISH_COUNT = int(os.environ.get("TAG_MAX_PUBLISH_COUNT", "50"))
# How much of a tag's relevance comes from the model's own 0-100 judgement once it has scored the
# tag (0 = keyword rules only, 1 = model only). The keyword rules can't tell that "drake type beat"
# is a poor fit for a Ken Carson beat; the model can.
TAG_LLM_RELEVANCE_BLEND = max(0.0, min(1.0, float(os.environ.get("TAG_LLM_RELEVANCE_BLEND", "0.6"))))

TAG_KEYWORD_CACHE_COLLECTION = "tag_keyword_cache"
YOUTUBE_TAGS_CHAR_LIMIT = 500


def youtube_tags_char_count(tags: list[str]) -> int:
    """Characters YouTube counts toward its 500 limit: tags joined by commas, and a tag that
    contains a space is wrapped in quotes, which count too."""
    clean = [str(tag or "").strip() for tag in tags or []]
    clean = [tag for tag in clean if tag]
    if not clean:
        return 0
    return sum(len(tag) + (2 if " " in tag else 0) for tag in clean) + len(clean) - 1


# Rough share of the 500 characters each kind of tag should get, so a list isn't all one kind.
TAG_BUCKET_SHARE = {"core": 0.40, "crossover": 0.25, "sound": 0.20, "long_tail": 0.15}
# The same for the kinds a tag run is balanced on (see tag_mix.tag_kind).
TAG_KIND_SHARE = {"core": 0.32, "artist": 0.14, "crossover": 0.24, "song": 0.10, "sound": 0.20}
# Always keep this many of the best-scoring tags, whatever their kind.
TAG_SET_ANCHORS = 1
_FILLER_TOKENS = {"type", "beat", "beats", "instrumental", "x"}
# "type beat" tags: the first few go in freely; after that they may make up at most this share
# of the list, and never more than TYPE_BEAT_MAX in all (misspellings included). Past three or
# four, another "<artist> ... type beat" adds little that YouTube doesn't already match.
TYPE_BEAT_FREE = int(os.environ.get("TAG_TYPE_BEAT_FREE", "3"))
TYPE_BEAT_SHARE = float(os.environ.get("TAG_TYPE_BEAT_SHARE", "0.45"))
TYPE_BEAT_MAX = int(os.environ.get("TAG_TYPE_BEAT_MAX", "9"))
# Song or album titles with "type beat" ("hotline bling type beat"): a few, not half the list.
SONG_TAG_MAX = int(os.environ.get("TAG_SONG_MAX", "3"))
# Type beat tags that don't name the artist (close artists, songs, sounds). The artist's own type
# beat tags ("free drake type beat", "drake x future type beat") come first in the type beat slots.
# Five, so the artist's top songs ("sicko mode type beat", at most SONG_TAG_MAX) leave room for an
# album or a close artist, like the landing page examples.
OTHER_TYPE_BEAT_MAX = int(os.environ.get("TAG_OTHER_TYPE_BEAT_MAX", "5"))
# Of those, type beat tags for another artist alone ("osamason type beat" in a Che run): one at
# most, so a close artist's own tags don't make the list read as theirs.
OTHER_ARTIST_TYPE_BEAT_MAX = int(os.environ.get("TAG_OTHER_ARTIST_TYPE_BEAT_MAX", "1"))
OTHER_ARTIST_ALONE_FACTOR = 0.5


def tag_bucket(tag: str, artist_name: str = "") -> str:
    """crossover: "a x b" or another artist's type beat. long_tail: five words or more.
    core: the artist's own type-beat tags. sound: genre / mood tags without "type beat"."""
    key = normalize_tag_key(tag)
    artist_key = normalize_tag_key(artist_name)
    words = key.split()
    if " x " in f" {key} ":
        return "crossover"
    if len(words) >= 5:
        return "long_tail"
    if "type beat" in key:
        return "core" if artist_key and artist_key in key else "crossover"
    return "sound"


def _tag_cost(tag: str, first: bool) -> int:
    return len(tag) + (2 if " " in tag else 0) + (0 if first else 1)


def _content_tokens(tag: str) -> set[str]:
    return {token for token in normalize_tag_key(tag).split() if token not in _FILLER_TOKENS}


# A few tags spell the artist the way people mistype them; those searches still find the video.
MISSPELLING_SLOTS_MIN = 1
MISSPELLING_SLOTS_MAX = 2
# Autocomplete demand a misspelling needs before it earns a slot (a real, if smaller, search).
MISSPELLING_MIN_DEMAND = 20.0


def artist_misspellings(artist_name: str, limit: int = 6) -> list[str]:
    """Common ways people mistype an artist's name, most likely first. Never the real spelling.

    Joined words ("kencarson"), a doubled letter typed once ("travis scot"), a final i/y swap
    ("playboy carti"), and ph/ck spelled as they sound. Demand from autocomplete decides which
    of these are worth a tag; this only proposes them.
    """
    name = normalize_tag_key(artist_name)
    if not name or len(name.replace(" ", "")) < 3:
        return []
    words = name.split()
    variants: list[str] = []

    def add(candidate: str) -> None:
        candidate = normalize_tag_key(candidate)
        if candidate and candidate != name and candidate not in variants:
            variants.append(candidate)

    if len(words) > 1:
        add("".join(words))
    for i, word in enumerate(words):
        collapsed = re.sub(r"([a-z])\1", r"\1", word)
        if collapsed != word:
            add(" ".join(words[:i] + [collapsed] + words[i + 1:]))
    for i, word in enumerate(words):
        if len(word) >= 3 and word[-1] in "iy":
            swapped = word[:-1] + ("y" if word[-1] == "i" else "i")
            add(" ".join(words[:i] + [swapped] + words[i + 1:]))
    for pattern, replacement in (("ph", "f"), ("ck", "k")):
        if pattern in name:
            add(name.replace(pattern, replacement))
    return variants[:limit]


def misspelling_tags(artist_name: str, limit: int = 6) -> list[str]:
    """`<misspelled artist> type beat` candidates for a tag run."""
    return [f"{variant} type beat" for variant in artist_misspellings(artist_name, limit)]


_OVERLAP_SKIP = {"x", "type", "beat", "beats"}


def _overlap_tokens(tag: str) -> set[str]:
    """The words that say what a tag is about. "type beat" is in half the list, so it doesn't
    count toward two tags repeating each other."""
    return {token for token in normalize_tag_key(tag).split() if token not in _OVERLAP_SKIP}


def select_tag_set(
    entries: list[dict[str, Any]],
    *,
    artist_name: str = "",
    limit: int = YOUTUBE_TAGS_CHAR_LIMIT,
    misspellings: list[dict[str, Any]] | None = None,
    anchor: str | None = None,
    other_artists: dict[str, str] | None = None,
) -> list[str]:
    """Choose the set of tags that best fills YouTube's character limit without repeating itself.

    The best tag (or `anchor`, the exact search, when it's in the pool) always goes in first.
    After that each pick weighs a tag's score (squared, so quality leads), how much new it adds
    (word overlap with tags already chosen), whether its kind (tag_mix.tag_kind: the artist's
    type beat tags, the artist's name and instrumentals, pairings and close artists, songs, the
    sound) already has its share of the space, and its length (mildly, so more good tags fit).
    "type beat" tags are capped (TYPE_BEAT_*), and so are song-title tags (SONG_TAG_MAX).

    `misspellings` (entries like the others, best first) get up to MISSPELLING_SLOTS_MAX slots.
    Entries may carry a `source`, which helps tell a song title from a producer or close artist.

    `other_artists` (tag_mix.other_artist_names) keeps close artists from crowding the list: each
    other artist appears in at most one tag, a tag naming two or more other artists is skipped,
    and at most OTHER_ARTIST_TYPE_BEAT_MAX type beat tags may name another artist but not the
    searched one ("osamason type beat" in a Che run). Leave it out for a style, where other
    artists are the point.

    Returned with the anchor first, "<artist> type beat" next, then best first, misspellings last.
    """
    misspelling_entries: list[dict[str, Any]] = []
    misspelling_keys: set[str] = set()
    for entry in misspellings or []:
        tag = str(entry.get("tag") or "").strip()
        key = normalize_tag_key(tag)
        if tag and key not in misspelling_keys:
            misspelling_keys.add(key)
            misspelling_entries.append({"tag": tag, "score": float(entry.get("score") or 0), "kind": "core"})
    misspelling_entries = misspelling_entries[:MISSPELLING_SLOTS_MAX]

    pool: list[dict[str, Any]] = []
    seen: set[str] = set(misspelling_keys)
    artist_key = normalize_tag_key(artist_name)
    for entry in entries:
        tag = str(entry.get("tag") or "").strip()
        key = normalize_tag_key(tag)
        if tag and key not in seen:
            seen.add(key)
            kind = tag_mix.tag_kind(tag, artist_name, str(entry.get("source") or ""))
            pool.append({
                "tag": tag,
                "score": float(entry.get("score") or 0),
                "kind": kind,
                "type_beat": tag_mix.is_type_beat(tag),
                "names_artist": bool(artist_key) and f" {artist_key} " in f" {key} ",
                "others": tag_mix.artists_named_in(tag, other_artists) if other_artists else set(),
            })
    pool.sort(key=lambda item: -item["score"])

    picked: list[dict[str, Any]] = []
    used = 0
    kind_chars = {kind: 0 for kind in TAG_KIND_SHARE}
    type_beat_max = max(1, TYPE_BEAT_MAX - len(misspelling_entries))

    def take(item: dict[str, Any]) -> None:
        nonlocal used
        cost = _tag_cost(item["tag"], first=not picked)
        picked.append(item)
        used += cost
        kind_chars[item["kind"]] += cost
        pool.remove(item)

    def type_beat_count() -> int:
        return sum(1 for item in picked if item["type_beat"])

    def allowed(item: dict[str, Any], relaxed: bool) -> bool:
        if item["others"]:
            if len(item["others"]) > 1:
                return False
            if any(item["others"] & p.get("others", set()) for p in picked):
                return False
            if not item["names_artist"] and not relaxed and any(
                p["names_artist"] and p["others"] == item["others"] for p in pool
            ):
                # Hold "osamason" back while "che x osamason type beat" may still go in.
                return False
            if (
                item["type_beat"]
                and not item["names_artist"]
                and sum(1 for p in picked if p["type_beat"] and p.get("others") and not p["names_artist"]) >= OTHER_ARTIST_TYPE_BEAT_MAX
            ):
                return False
        if item["kind"] == "song" and sum(1 for p in picked if p["kind"] == "song") >= SONG_TAG_MAX:
            return False
        if not item["type_beat"]:
            return True
        count = type_beat_count()
        if count >= type_beat_max:
            return False
        if not item["names_artist"] and sum(1 for p in picked if p["type_beat"] and not p["names_artist"]) >= OTHER_TYPE_BEAT_MAX:
            return False
        if count < TYPE_BEAT_FREE or relaxed:
            return True
        return (count + 1) <= TYPE_BEAT_SHARE * (len(picked) + 1)

    anchor_key = normalize_tag_key(anchor) if anchor else ""
    first = next((item for item in pool if anchor_key and normalize_tag_key(item["tag"]) == anchor_key), None)
    for item in [first] if first else list(pool[:TAG_SET_ANCHORS]):
        if used + _tag_cost(item["tag"], first=not picked) <= limit:
            take(item)
    # "<artist> type beat" is the most searched form, so it goes in even when the exact search
    # ("dark ken carson type beat") went first and shares most of its words.
    plain_key = f"{artist_key} type beat" if artist_key else ""
    plain = next((item for item in pool if plain_key and normalize_tag_key(item["tag"]) == plain_key), None)
    if plain and used + _tag_cost(plain["tag"], first=not picked) <= limit:
        take(plain)

    def fill(relaxed: bool) -> None:
        while pool:
            best, best_value = None, 0.0
            for item in pool:
                cost = _tag_cost(item["tag"], first=not picked)
                if used + cost > limit or not allowed(item, relaxed):
                    continue
                over_share = kind_chars[item["kind"]] / limit - TAG_KIND_SHARE[item["kind"]]
                kind_factor = 1.0 if over_share <= 0 else max(0.4, 1 - 2 * over_share)
                tokens = _overlap_tokens(item["tag"])
                overlap = max(
                    (len(tokens & _overlap_tokens(other["tag"])) / len(tokens | _overlap_tokens(other["tag"])) for other in picked),
                    default=0.0,
                ) if tokens else 0.0
                value = item["score"] ** 2 * kind_factor * (1 - 0.6 * overlap) / cost ** 0.35
                if item["others"] and not item["names_artist"]:
                    # A close artist's slot goes to the pairing ("che x osamason type beat")
                    # before their name or type beat alone, which don't mention the artist searched.
                    value *= OTHER_ARTIST_ALONE_FACTOR
                if value > best_value:
                    best, best_value = item, value
            if best is None:
                return
            take(best)

    fill(relaxed=False)
    if used < 0.8 * limit:
        # Few other kinds of tag left to choose from (an artist nobody has written about yet):
        # let a few more type beat tags in, still within TYPE_BEAT_MAX, rather than leave the
        # space empty.
        fill(relaxed=True)

    if misspelling_entries:
        _fit_misspellings(picked, misspelling_entries, limit)

    def order(item: dict[str, Any]) -> tuple:
        lead = 0 if (first is not None and item is first) else 1 if (plain is not None and item is plain) else 2
        return (lead, 1 if item.get("misspelling") else 0, -item["score"])

    picked.sort(key=order)
    return [item["tag"] for item in picked]


def _fit_misspellings(picked: list[dict[str, Any]], misspellings: list[dict[str, Any]], limit: int) -> None:
    """Add misspellings where they fit, up to MISSPELLING_SLOTS_MAX; drop the weakest regular
    tags (never the first one) to fit MISSPELLING_SLOTS_MIN."""
    want_min = min(MISSPELLING_SLOTS_MIN, len(misspellings))

    def fits(item: dict[str, Any]) -> bool:
        return youtube_tags_char_count([*(p["tag"] for p in picked), item["tag"]]) <= limit

    added = 0
    for item in misspellings:
        if added >= MISSPELLING_SLOTS_MAX:
            break
        if fits(item):
            picked.append({**item, "misspelling": True, "type_beat": True})
            added += 1
    remaining = [item for item in misspellings if not any(p["tag"] == item["tag"] for p in picked)]
    while added < want_min and remaining:
        regular = [p for p in picked[TAG_SET_ANCHORS:] if not p.get("misspelling")]
        if not regular:
            break
        if fits(remaining[0]):
            picked.append({**remaining.pop(0), "misspelling": True, "type_beat": True})
            added += 1
            continue
        picked.remove(min(regular, key=lambda p: p["score"]))


def fit_tags_to_char_limit(tags: list[str], limit: int = YOUTUBE_TAGS_CHAR_LIMIT) -> list[str]:
    """Keep tags in order (best first) while they fit under YouTube's limit. A tag that doesn't fit
    is skipped rather than ending the list, so shorter tags further down can use the space left."""
    kept: list[str] = []
    used = 0
    for tag in tags or []:
        clean = str(tag or "").strip()
        if not clean:
            continue
        cost = len(clean) + (2 if " " in clean else 0) + (1 if kept else 0)
        if used + cost > limit:
            continue
        kept.append(clean)
        used += cost
    return kept


def normalize_tag_key(tag: str) -> str:
    return re.sub(r"\s+", " ", str(tag or "").strip().lower())


def normalize_demand_score(median_views: int) -> float:
    if median_views <= 0:
        return 8.0
    # log-scale: ~1k→28, ~10k→40, ~100k→55, ~1M→75, ~2M→82
    scaled = (math.log10(median_views + 1) / math.log10(2_000_000)) * 100
    return max(5.0, min(100.0, scaled))


def normalize_competition_score(total_results: int) -> float:
    if total_results <= 0:
        return 5.0
    if total_results < 300:
        return 18.0
    if total_results < 2_000:
        return 55.0
    if total_results < 25_000:
        return 85.0
    if total_results < 200_000:
        return 92.0
    if total_results < 1_500_000:
        return 72.0
    return 48.0


def fetch_tag_youtube_metrics(youtube: Any, tag: str, include_views: bool = True) -> dict[str, Any]:
    """Sync YouTube search (100 units) for one tag query, plus view stats (1 unit) if asked."""
    clean_tag = str(tag or "").strip()
    empty: dict[str, Any] = {
        "tag": clean_tag,
        "total_results": 0,
        "median_views": 0,
        "avg_views": 0,
        "top_titles": [],
        "video_count_sampled": 0,
    }
    if not clean_tag or youtube is None:
        return empty

    try:
        search_payload = (
            youtube.search()
            .list(q=clean_tag, part="snippet", type="video", maxResults=5, safeSearch="none")
            .execute()
        )
    except Exception as exc:
        logger.warning("YouTube search failed for tag %r: %s", clean_tag, exc)
        return empty

    total_results = int((search_payload.get("pageInfo") or {}).get("totalResults") or 0)
    items = search_payload.get("items") or []
    video_ids: list[str] = []
    top_titles: list[str] = []
    for item in items:
        vid = (item.get("id") or {}).get("videoId")
        if vid:
            video_ids.append(vid)
        title = (item.get("snippet") or {}).get("title") or ""
        if title:
            top_titles.append(title)

    phrase = normalize_tag_key(clean_tag)
    exact_title_matches = sum(1 for title in top_titles if phrase and phrase in normalize_tag_key(title))

    view_counts: list[int] = []
    if video_ids and include_views:
        try:
            stats_payload = (
                youtube.videos()
                .list(part="statistics,snippet", id=",".join(video_ids))
                .execute()
            )
            for item in stats_payload.get("items") or []:
                raw_views = (item.get("statistics") or {}).get("viewCount")
                try:
                    view_counts.append(int(raw_views or 0))
                except (TypeError, ValueError):
                    view_counts.append(0)
        except Exception as exc:
            logger.warning("YouTube video stats failed for tag %r: %s", clean_tag, exc)

    med_views = int(median(view_counts)) if view_counts else 0
    avg_views = int(sum(view_counts) / len(view_counts)) if view_counts else 0
    return {
        "tag": clean_tag,
        "total_results": total_results,
        "median_views": med_views,
        "avg_views": avg_views,
        "top_titles": top_titles[:5],
        "video_count_sampled": len(view_counts),
        "exact_title_matches": exact_title_matches,
        "searched": True,
    }


def competition_from_metrics(metrics: dict[str, Any] | None) -> float | None:
    """0-100, higher = easier to rank. None when this tag was never searched on YouTube."""
    if not metrics or not (metrics.get("searched") or int(metrics.get("total_results") or 0) > 0):
        return None
    score = normalize_competition_score(int(metrics.get("total_results") or 0))
    titles = metrics.get("top_titles") or []
    if titles:
        # Top results that already use the exact phrase in their title are harder to beat.
        share = int(metrics.get("exact_title_matches") or 0) / len(titles)
        score *= 1 - 0.35 * share
    return max(5.0, min(100.0, score))


def compute_composite_tag_score(
    *,
    metrics: dict[str, Any],
    relevance_score: float,
    relevance_reason: str = "",
    demand: float | None = None,
    demand_known: bool = True,
) -> dict[str, Any]:
    """With `demand` (autocomplete, 0-100) it drives the score and unsearched tags get neutral
    competition; without it, the older view-count proxy is used. `demand_known=False` marks a
    neutral placeholder demand (autocomplete unavailable)."""
    if demand is not None:
        demand_norm = max(0.0, min(100.0, float(demand)))
        competition = competition_from_metrics(metrics)
        competition_norm = UNKNOWN_COMPETITION if competition is None else competition
    else:
        demand_norm = normalize_demand_score(int(metrics.get("median_views") or 0))
        competition_norm = normalize_competition_score(int(metrics.get("total_results") or 0))
    relevance_norm = max(0.0, min(100.0, float(relevance_score)))

    raw = (
        TAG_SCORE_DEMAND_WEIGHT * demand_norm
        + TAG_SCORE_COMPETITION_WEIGHT * competition_norm
        + TAG_SCORE_RELEVANCE_WEIGHT * relevance_norm
    )
    composite = max(1, min(100, round(raw)))

    med = int(metrics.get("median_views") or 0)
    total = int(metrics.get("total_results") or 0)
    if demand is not None:
        if not demand_known:
            reason = relevance_reason or "Search demand unknown; scored on relevance."
        elif demand_norm >= 55:
            reason = "Suggested by YouTube search after only part of it is typed, so people search it often."
        elif demand_norm >= 20:
            reason = "A real YouTube search, but a smaller one."
        else:
            reason = "YouTube search doesn't suggest this phrase, so few people search it."
    elif composite >= 60:
        reason = (
            f"Strong YouTube demand proxy ({med:,} median views on top results) "
            f"with workable competition ({total:,} matching videos)."
        )
    elif composite >= TAG_MIN_PUBLISH_SCORE:
        reason = (
            f"Acceptable search demand ({med:,} median views) for this niche query."
        )
    else:
        reason = relevance_reason or "Low demand/competition signals on YouTube for this exact phrase."

    return {
        "score": composite,
        "demand": round(demand_norm, 1),
        "competition": round(competition_norm, 1),
        "relevance": round(relevance_norm, 1),
        "reason": reason,
        "monthly_search_proxy": med,
        "total_results": total,
        "demand_source": ("autocomplete" if demand_known else "unknown") if demand is not None else "views",
        "competition_known": demand is None or competition_from_metrics(metrics) is not None,
    }


def tag_signals(breakdown: dict[str, Any] | None) -> dict[str, str]:
    """Plain labels for the app: demand high/medium/low and competition low/medium/high, or
    "unknown" when we have no real data (older runs scored on view counts count as unknown)."""
    breakdown = breakdown or {}
    demand = "unknown"
    if breakdown.get("demand_source") == "autocomplete":
        value = float(breakdown.get("demand") or 0)
        demand = "high" if value >= 55 else "medium" if value >= 20 else "low"
    competition = "unknown"
    if breakdown.get("competition_known") and breakdown.get("demand_source") in ("autocomplete", "unknown"):
        value = float(breakdown.get("competition") or 0)
        competition = "low" if value >= 70 else "medium" if value >= 40 else "high"
    signals: dict[str, Any] = {"demand": demand, "competition": competition}
    record = breakdown.get("track_record") or {}
    boost = float(record.get("boost") or 0)
    if boost >= 2 or boost <= -2:
        # How this tag's videos did on SendMyBeat against their channels' normal.
        signals["record"] = "proven" if boost > 0 else "weak"
        signals["record_videos"] = int(record.get("videos") or 0)
    return signals


def parse_llm_relevance(parsed: Any) -> dict[str, float]:
    """Read the model's per-tag relevance (0-100) from its JSON reply. Accepts
    {"relevance": {"tag": 87}} or {"relevance": [{"tag": "...", "relevance": 87}]}; anything
    unreadable is skipped, so a reply without scores changes nothing."""
    if not isinstance(parsed, dict):
        return {}
    raw = parsed.get("relevance")
    pairs: list[tuple[Any, Any]] = []
    if isinstance(raw, dict):
        pairs = list(raw.items())
    elif isinstance(raw, list):
        for item in raw:
            if isinstance(item, dict):
                pairs.append((item.get("tag"), item.get("relevance", item.get("score"))))
    scores: dict[str, float] = {}
    for tag, value in pairs:
        key = normalize_tag_key(tag) if isinstance(tag, str) else ""
        if not key or isinstance(value, bool):
            continue
        try:
            number = float(value)
        except (TypeError, ValueError):
            continue
        if math.isnan(number):
            continue
        scores[key] = max(0.0, min(100.0, number))
    return scores


def apply_llm_relevance(
    entry: dict[str, Any],
    llm_relevance: float,
    blend: float = TAG_LLM_RELEVANCE_BLEND,
) -> dict[str, Any]:
    """Blend the model's relevance into a scored tag and move its score by the same share the
    relevance weight gives it. Demand, competition and track record stay as they were. Applying it
    twice starts again from the keyword relevance, so it never compounds."""
    breakdown = dict(entry.get("breakdown") or {})
    base = breakdown.get("heuristic_relevance", breakdown.get("relevance"))
    if base is None:
        return entry
    base = float(base)
    current = float(breakdown.get("relevance") if breakdown.get("relevance") is not None else base)
    llm_value = max(0.0, min(100.0, float(llm_relevance)))
    blended = (1.0 - blend) * base + blend * llm_value
    delta = TAG_SCORE_RELEVANCE_WEIGHT * (blended - current)
    score = max(1, min(100, round(int(entry.get("score") or 0) + delta)))
    breakdown["heuristic_relevance"] = round(base, 1)
    breakdown["llm_relevance"] = round(llm_value, 1)
    breakdown["relevance"] = round(blended, 1)
    updated = dict(entry)
    updated["score"] = score
    updated["breakdown"] = breakdown
    updated["signals"] = tag_signals(breakdown)
    return updated


def _cache_is_fresh(doc: dict[str, Any] | None, ttl_seconds: int) -> bool:
    if not doc:
        return False
    fetched_at = doc.get("fetched_at")
    if not isinstance(fetched_at, str) or not fetched_at.strip():
        return False
    try:
        fetched_dt = datetime.fromisoformat(fetched_at.replace("Z", "+00:00"))
        if fetched_dt.tzinfo is None:
            fetched_dt = fetched_dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return False
    age = (datetime.now(timezone.utc) - fetched_dt).total_seconds()
    return age <= ttl_seconds


async def get_cached_tag_metrics(db: Any, tag_key: str, ttl_seconds: int) -> dict[str, Any] | None:
    if db is None or not tag_key:
        return None
    doc = await db[TAG_KEYWORD_CACHE_COLLECTION].find_one({"tag_key": tag_key}, {"_id": 0})
    if not _cache_is_fresh(doc, ttl_seconds):
        return None
    metrics = doc.get("metrics")
    return metrics if isinstance(metrics, dict) else None


async def get_cached_tag_metrics_many(db: Any, tag_keys: list[str], ttl_seconds: int) -> dict[str, dict[str, Any]]:
    """Fresh cached metrics for many tags in one query (one round trip, not one per tag)."""
    keys = [key for key in dict.fromkeys(tag_keys) if key]
    if db is None or not keys:
        return {}
    out: dict[str, dict[str, Any]] = {}
    try:
        cursor = db[TAG_KEYWORD_CACHE_COLLECTION].find({"tag_key": {"$in": keys}}, {"_id": 0})
        docs = await cursor.to_list(len(keys))
    except (AttributeError, TypeError):
        # A store without find/to_list (some test fakes): one lookup per tag.
        for key in keys:
            metrics = await get_cached_tag_metrics(db, key, ttl_seconds)
            if metrics is not None:
                out[key] = metrics
        return out
    for doc in docs or []:
        key = (doc or {}).get("tag_key")
        if key in out or not _cache_is_fresh(doc, ttl_seconds):
            continue
        metrics = doc.get("metrics")
        if isinstance(metrics, dict):
            out[key] = metrics
    return out


async def set_cached_tag_metrics(db: Any, tag_key: str, metrics: dict[str, Any]) -> None:
    if db is None or not tag_key:
        return
    now = datetime.now(timezone.utc).isoformat()
    await db[TAG_KEYWORD_CACHE_COLLECTION].update_one(
        {"tag_key": tag_key},
        {
            "$set": {
                "tag_key": tag_key,
                "metrics": metrics,
                "fetched_at": now,
                "updated_at": now,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )


def build_scored_tag_entry(
    *,
    tag: str,
    source: str,
    metrics: dict[str, Any],
    composite: dict[str, Any],
    relevance_entry: dict[str, Any] | None = None,
) -> dict[str, Any]:
    breakdown = {
        "demand": composite.get("demand"),
        "competition": composite.get("competition"),
        "relevance": composite.get("relevance"),
        "monthly_search_proxy": composite.get("monthly_search_proxy"),
        "demand_source": composite.get("demand_source"),
        "competition_known": composite.get("competition_known"),
        "total_results": composite.get("total_results"),
        "median_views": metrics.get("median_views"),
        "avg_views": metrics.get("avg_views"),
    }
    if isinstance(relevance_entry, dict) and isinstance(relevance_entry.get("breakdown"), dict):
        breakdown["relevance_detail"] = relevance_entry.get("breakdown")

    return {
        "tag": tag,
        "score": int(composite.get("score") or 0),
        "reason": str(composite.get("reason") or ""),
        "breakdown": breakdown,
        "signals": tag_signals(breakdown),
        "source": source,
        "feedback_counts": (relevance_entry or {}).get("feedback_counts") or {"kept": 0, "removed": 0},
    }


async def resolve_tag_metrics(
    *,
    youtube: Any,
    db: Any,
    tag: str,
    ttl_seconds: int,
    api_calls_counter: list[int],
) -> dict[str, Any]:
    tag_key = normalize_tag_key(tag)
    cached = await get_cached_tag_metrics(db, tag_key, ttl_seconds)
    if cached is not None:
        return cached

    metrics = await asyncio.to_thread(fetch_tag_youtube_metrics, youtube, tag)
    api_calls_counter[0] += 1
    await set_cached_tag_metrics(db, tag_key, metrics)
    return metrics


def prioritize_tags_for_lookup(
    tags_with_sources: list[tuple[str, str]],
    *,
    artist_name: str,
) -> list[tuple[str, str]]:
    artist_key = normalize_tag_key(artist_name)

    def sort_key(item: tuple[str, str]) -> tuple[int, int, str]:
        tag, source = item
        exact = normalize_tag_key(tag)
        source_rank = {
            "youtube": 0,
            "youtube_titles": 0,
            "youtube_tracks": 0,
            "top_songs": 0,
            "custom": 1,
            "spotify": 2,
            "spotify_tracks": 2,
            "soundcloud": 3,
            "soundcloud_tracks": 3,
            "llm": 4,
            "artist_nest": 0,
        }.get(source, 5)
        has_artist = 0 if artist_key and artist_key in exact else 1
        has_type_beat = 0 if "type beat" in exact else 1
        return (source_rank, has_artist + has_type_beat, exact)

    seen: set[str] = set()
    ordered: list[tuple[str, str]] = []
    for tag, source in sorted(tags_with_sources, key=sort_key):
        key = normalize_tag_key(tag)
        if not key or key in seen:
            continue
        seen.add(key)
        ordered.append((tag, source))
    return ordered


async def score_tags_with_youtube_proxy(
    *,
    youtube: Any,
    db: Any,
    tags_with_sources: list[tuple[str, str]],
    query: str,
    artist_name: str,
    beat_tokens: set[str],
    relevance_scorer: Callable[..., dict[str, Any]],
    kept_counts: dict[str, int] | None = None,
    removed_counts: dict[str, int] | None = None,
    source_map: dict[str, str] | None = None,
    min_score: int | None = None,
    max_lookups: int | None = None,
    cache_ttl_seconds: int | None = None,
    quota_budget: list[int] | None = None,
    demand_lookup: Callable[..., Any] | None = None,
    track_record: dict[str, dict] | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """
    Score every candidate. Returns all scored entries (best first) and a stats dict.

    1. Demand for every tag from YouTube autocomplete (`demand_lookup`, no API quota).
    2. Competition from cached YouTube searches; the best few uncached tags are searched while
       `quota_budget` (search calls left in this run, shared with the caller) and the project's
       daily search count both allow.
    3. Relevance from `relevance_scorer`.
    4. A few points up or down from `track_record`: how the tag's past SendMyBeat uploads did.
    """
    min_score = TAG_MIN_PUBLISH_SCORE if min_score is None else int(min_score)
    max_lookups = TAG_METRICS_MAX_LOOKUPS if max_lookups is None else int(max_lookups)
    cache_ttl = TAG_METRICS_CACHE_TTL_SECONDS if cache_ttl_seconds is None else int(cache_ttl_seconds)
    budget = quota_budget if quota_budget is not None else [TAG_SEARCH_CALL_BUDGET]
    kept_counts = kept_counts or {}
    removed_counts = removed_counts or {}
    source_map = source_map or {}

    ordered = prioritize_tags_for_lookup(tags_with_sources, artist_name=artist_name)

    demand_by_key: dict[str, tuple[float | None, dict[str, Any]]] = {}
    demand_stats: dict[str, Any] = {"enabled": demand_lookup is not None}

    async def lookup_demand() -> None:
        nonlocal demand_by_key
        if demand_lookup is None or not ordered:
            return
        try:
            demand_by_key, lookup_stats = await demand_lookup(db, [tag for tag, _ in ordered])
            demand_stats.update(lookup_stats)
        except Exception as exc:
            logger.warning("Autocomplete demand lookup failed: %s", exc)
            demand_stats["error"] = str(exc)

    async def lookup_cache() -> dict[str, dict[str, Any]]:
        try:
            return await get_cached_tag_metrics_many(db, [normalize_tag_key(tag) for tag, _ in ordered], cache_ttl)
        except Exception as exc:
            logger.warning("Tag metrics cache read failed: %s", exc)
            return {}

    # Autocomplete and the competition cache don't depend on each other.
    _, cached_metrics = await asyncio.gather(lookup_demand(), lookup_cache())

    relevance_by_key: dict[str, dict[str, Any]] = {}
    metrics_by_key: dict[str, dict[str, Any]] = dict(cached_metrics)
    cache_hits = len(metrics_by_key)
    for tag, source in ordered:
        tag_key = normalize_tag_key(tag)
        relevance_by_key[tag_key] = relevance_scorer(
            tag=tag,
            query=query,
            artist_name=artist_name,
            beat_tokens=beat_tokens,
            source=source_map.get(tag_key, source),
            kept_count=kept_counts.get(tag_key, 0),
            removed_count=removed_counts.get(tag_key, 0),
        )

    def demand_of(tag_key: str) -> tuple[float, bool]:
        value, _ = demand_by_key.get(tag_key, (None, {}))
        return (UNKNOWN_DEMAND, False) if value is None else (float(value), True)

    # Spend the remaining YouTube budget on the most promising tags we have no competition data for.
    api_calls = 0
    daily_cap_reached = False
    if youtube is not None:
        unsearched = [(tag, source) for tag, source in ordered if normalize_tag_key(tag) not in metrics_by_key]
        unsearched.sort(
            key=lambda item: -(
                demand_of(normalize_tag_key(item[0]))[0]
                + float(relevance_by_key[normalize_tag_key(item[0])].get("score") or 0)
            )
        )
        to_search: list[str] = []
        for tag, _source in unsearched:
            if api_calls >= max_lookups or budget[0] < SEARCH_CALL:
                break
            # Every user shares the project's daily searches; near the cap, score from the cache.
            if not await youtube_quota.try_use_searches(db, SEARCH_CALL):
                daily_cap_reached = True
                break
            budget[0] -= SEARCH_CALL
            api_calls += 1
            to_search.append(tag)
        # One at a time: the YouTube client's connection isn't safe to share across threads.
        for tag in to_search:
            metrics = await asyncio.to_thread(fetch_tag_youtube_metrics, youtube, tag, False)
            if metrics.get("searched"):
                metrics_by_key[normalize_tag_key(tag)] = metrics
                await set_cached_tag_metrics(db, normalize_tag_key(tag), metrics)

    scored_by_key: dict[str, dict[str, Any]] = {}
    for tag, source in ordered:
        tag_key = normalize_tag_key(tag)
        if tag_key in scored_by_key:
            continue
        relevance_entry = relevance_by_key[tag_key]
        metrics = metrics_by_key.get(tag_key) or {"tag": tag, "total_results": 0, "median_views": 0}
        demand, known = demand_of(tag_key)
        composite = compute_composite_tag_score(
            metrics=metrics,
            relevance_score=float(relevance_entry.get("score") or 0),
            relevance_reason=str(relevance_entry.get("reason") or ""),
            demand=demand,
            demand_known=known,
        )
        record = (track_record or {}).get(tag_key)
        boost = tag_outcomes.boost_for(record)
        if boost:
            composite["score"] = max(1, min(100, round(composite["score"] + boost)))
        entry = build_scored_tag_entry(
            tag=tag,
            source=source_map.get(tag_key, source),
            metrics=metrics,
            composite=composite,
            relevance_entry=relevance_entry,
        )
        entry["breakdown"]["autocomplete"] = demand_by_key.get(tag_key, (None, {}))[1]
        if record:
            entry["breakdown"]["track_record"] = {"videos": int(record.get("videos") or 0), "boost": round(boost, 1)}
            entry["signals"] = tag_signals(entry["breakdown"])
        scored_by_key[tag_key] = entry

    scored_list = sorted(
        scored_by_key.values(),
        key=lambda item: (-int(item.get("score") or 0), normalize_tag_key(item.get("tag"))),
    )
    stats = {
        "min_publish_score": min_score,
        "max_lookups": max_lookups,
        "api_calls": api_calls,
        "search_calls_left": budget[0],
        "daily_search_cap_reached": daily_cap_reached,
        "cache_hits": cache_hits,
        "candidates_considered": len(ordered),
        "candidates_scored": len(scored_by_key),
        "autocomplete": demand_stats,
    }
    return scored_list, stats


def filter_scored_tags_by_threshold(
    scored_tags: list[dict[str, Any]],
    *,
    min_score: int,
) -> tuple[list[str], list[dict[str, Any]], int]:
    """Returns (tag strings, scored entries, effective_min_score used)."""
    passed = [entry for entry in scored_tags if int(entry.get("score") or 0) >= min_score]
    if len(passed) >= TAG_MIN_PACK_SIZE:
        tags = [str(entry.get("tag") or "") for entry in passed if entry.get("tag")]
        return tags, passed, min_score

    relaxed = max(40, min_score - TAG_RELAXED_SCORE_DELTA)
    passed = [entry for entry in scored_tags if int(entry.get("score") or 0) >= relaxed]
    tags = [str(entry.get("tag") or "") for entry in passed if entry.get("tag")]
    return tags, passed, relaxed


def build_artist_nest_candidates(artist_name: str, type_beat_titles: list[str] | None = None) -> list[str]:
    """The artist's main search phrases. Raw search titles used to be added here too, which put
    whole video titles ("[FREE] Drake Type Beat 2026 - \"Gone\"") into tag lists; the cleaned
    candidates from those titles come in through _extract_typebeat_title_candidate instead."""
    artist = re.sub(r"\s+", " ", str(artist_name or "").strip())
    if not artist:
        return []
    return [
        f"{artist} type beat",
        f"free {artist} type beat",
        f"{artist} instrumental",
    ]
