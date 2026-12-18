"""What goes into a tag run besides "<x> type beat".

The tag set pages already know, for 150 artists and 21 styles, the artist's spellings, styles,
close artists and (for the indexed pages) hand-researched tags. That knowledge lives in the
frontend (src/lib/seoModel.js) and is copied to data/tag_knowledge.json by
frontend/scripts/export-tag-knowledge.js. This module reads it so a tag run can start from the
same researched tags, and adds the kinds of tags a type beat list needs that aren't "type beat"
at all: the artist's name, "<artist> instrumental", close artists, and the sound ("dark trap
beat", "rnb instrumental").

YouTube's own help says tags play a small role and matter most for misspellings, so a good list
is short on repeats: the exact search first, a few strong variants, then breadth.
"""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

KNOWLEDGE_PATH = Path(__file__).parent / "data" / "tag_knowledge.json"

# Kinds of tag, used to balance a list and to order it.
KIND_CORE = "core"          # the artist's own type beat tags: "drake type beat", "free drake type beat"
KIND_ARTIST = "artist"      # the artist without "type beat": "drake", "drake instrumental"
KIND_CROSSOVER = "crossover"  # pairings and close artists: "drake x future type beat", "future"
KIND_SONG = "song"          # a song or album name: "hotline bling type beat"
KIND_SOUND = "sound"        # genre, mood, tempo: "dark trap beat", "rnb instrumental"

# Words buyers add to say what a beat sounds like. Used to spot them in a query and in tags.
SOUND_WORDS = {
    "dark", "melodic", "hard", "sad", "emotional", "chill", "aggressive", "bouncy", "smooth",
    "ambient", "atmospheric", "piano", "guitar", "sample", "soul", "soulful", "jazzy", "rnb",
    "trap", "drill", "rage", "plugg", "pluggnb", "boom", "bap", "lofi", "phonk", "jerk",
    "afrobeats", "afro", "dancehall", "reggaeton", "club", "jersey", "detroit", "memphis",
    "west", "coast", "uk", "ny", "latin", "emo", "hyperpop", "synth", "distorted", "experimental",
    "psychedelic", "underground", "old", "school", "orchestral", "cinematic", "flute", "bells",
    "violin", "vocal", "happy", "upbeat", "slow", "fast", "beat", "switch",
}

_FILLER = {"type", "beat", "beats", "instrumental", "instrumentals", "free", "x", "for", "profit"}


def normalize(text: Any) -> str:
    key = str(text or "").lower().replace("&", "n")
    key = re.sub(r"[^a-z0-9\s]", " ", key)
    return re.sub(r"\s+", " ", key).strip()


def current_year() -> int:
    return datetime.now(ZoneInfo("America/Los_Angeles")).year


def _style_phrase(style: str) -> str:
    """How buyers type a style: "r&b" is searched as "rnb"."""
    return normalize(style)


@lru_cache(maxsize=1)
def _knowledge() -> dict[str, Any]:
    try:
        with open(KNOWLEDGE_PATH, encoding="utf-8") as handle:
            data = json.load(handle)
    except (OSError, ValueError):
        return {"artists": {}, "styles": {}}
    return {"artists": data.get("artists") or {}, "styles": data.get("styles") or {}}


@lru_cache(maxsize=1)
def _name_index() -> list[tuple[str, str, str]]:
    """(normalized name, kind, slug), longest names first so "lil uzi vert" beats "uzi"."""
    entries: list[tuple[str, str, str]] = []
    for kind in ("artists", "styles"):
        for slug, item in _knowledge()[kind].items():
            names = {normalize(item.get("name")), normalize(slug.replace("-", " "))}
            names.update(normalize(alias) for alias in item.get("aliases") or [])
            for name in names:
                if len(name) >= 3:
                    entries.append((name, kind, slug))
    entries.sort(key=lambda entry: (-len(entry[0]), entry[1]))
    return entries


def find_profile(text: str) -> dict[str, Any] | None:
    """The artist (or style) a query or artist string is about, if the site knows it.

    Matches whole words, longest name first, artists before styles. Returns the profile with
    `slug`, `kind`, and `descriptors`: the query's other words that describe the sound
    ("dark", "melodic"), which make good sound tags.
    """
    key = f" {normalize(text)} "
    if not key.strip():
        return None
    for name, kind, slug in _name_index():
        if f" {name} " not in key:
            continue
        item = _knowledge()[kind][slug]
        rest = key.replace(f" {name} ", " ")
        descriptors = [word for word in rest.split() if word in SOUND_WORDS and word not in _FILLER]
        return {**item, "slug": slug, "kind": "artist" if kind == "artists" else "style", "matched": name, "descriptors": descriptors}
    return None


def resolve_artist(artist_string: str) -> tuple[str, dict[str, Any] | None]:
    """(artist name to use, profile) for the artist part of a query.

    "dark drake" -> ("drake", Drake's profile): the extra words describe the sound. "drizzy" ->
    ("drake", ...). But "yung drake" stays "yung drake" with no profile: that's another artist.
    """
    artist = normalize(artist_string)
    profile = find_profile(artist)
    if not profile:
        return artist, None
    leftover = [word for word in f" {artist} ".replace(f" {profile['matched']} ", " ").split()]
    if any(word not in SOUND_WORDS for word in leftover):
        return artist, None
    return normalize(profile.get("name")), profile


def query_descriptors(query: str, artist_name: str) -> list[str]:
    """Sound words in the query that aren't part of the artist's name."""
    artist_words = set(normalize(artist_name).split())
    return [
        word for word in normalize(query).split()
        if word in SOUND_WORDS and word not in _FILLER and word not in artist_words
    ]


def known_artist_names() -> set[str]:
    return {normalize(item.get("name")) for item in _knowledge()["artists"].values()}


@lru_cache(maxsize=1)
def _artist_name_groups() -> tuple[tuple[str, frozenset[str]], ...]:
    """(canonical name, every spelling) for each artist the site knows."""
    groups = []
    for slug, item in _knowledge()["artists"].items():
        canonical = normalize(item.get("name")) or normalize(slug.replace("-", " "))
        spellings = {canonical, normalize(slug.replace("-", " "))}
        spellings.update(normalize(alias) for alias in item.get("aliases") or [])
        groups.append((canonical, frozenset(s for s in spellings if len(s) >= 2)))
    return tuple(groups)


def other_artist_names(artist_name: str, profile: dict[str, Any] | None = None) -> dict[str, str]:
    """Spellings of artists other than the one searched, mapped to one canonical name each.

    Used so a tag run for one artist doesn't fill up with a close artist's tags: each other
    artist may appear in one tag. Covers every artist the site knows plus the profile's close
    artists. The searched artist's own spellings are left out.
    """
    own = {normalize(artist_name)}
    if profile:
        own.add(normalize(profile.get("name")))
        own.update(normalize(alias) for alias in profile.get("aliases") or [])
    own.discard("")
    out: dict[str, str] = {}
    for canonical, spellings in _artist_name_groups():
        if canonical in own or spellings & own:
            continue
        for spelling in spellings:
            out[spelling] = canonical
    for name in (profile or {}).get("related") or []:
        key = normalize(name)
        if key and key not in own:
            out.setdefault(key, key)
    return out


def artists_named_in(tag: str, names: dict[str, str]) -> set[str]:
    """The other artists (canonical names) a tag names.

    A name only counts where the tag is about an artist: a type beat tag, a pairing ("a x b"),
    or the name alone or with "instrumental" / "beat". So "future bass beat" isn't Future.
    """
    key = normalize(tag)
    if not key or not names:
        return set()
    about_artist = "type beat" in key or " x " in f" {key} "
    found: set[str] = set()
    padded = f" {key} "
    for spelling, canonical in names.items():
        if f" {spelling} " not in padded:
            continue
        if about_artist or key in (spelling, f"{spelling} instrumental", f"{spelling} beat", f"{spelling} beats"):
            found.add(canonical)
    return found


def build_mix_candidates(
    artist_name: str,
    query: str = "",
    *,
    profile: dict[str, Any] | None = None,
    year: int | None = None,
) -> list[tuple[str, str]]:
    """(tag, source) candidates beyond song-title type beats, best first.

    For an artist the site knows: its researched tags (source "curated"), spellings, styles and
    close artists. For anyone else: the artist's own variants and the sound words in the query.
    Sources: curated, artist_core, artist_plain, related, style.
    """
    year = year or current_year()
    if profile is None:
        artist, profile = resolve_artist(artist_name)
    else:
        artist = normalize(artist_name)
    if not artist:
        return []
    descriptors = list(dict.fromkeys(query_descriptors(query, artist) + list((profile or {}).get("descriptors") or [])))

    out: list[tuple[str, str]] = []
    seen: set[str] = set()

    def add(tag: str, source: str) -> None:
        clean = normalize(tag.replace("{year}", str(year)))
        if clean and clean not in seen and len(clean) <= 72:
            seen.add(clean)
            out.append((clean, source))

    exact = normalize(query)
    if exact.endswith("type beat") and f" {artist} " in f" {exact} ":
        add(exact, "artist_core")  # the search itself, e.g. "dark ken carson type beat"
    add(f"{artist} type beat", "artist_core")
    for tag in researched_tags(profile, year):
        add(tag, "curated")
    add(f"free {artist} type beat", "artist_core")
    add(f"{artist} type beat {year}", "artist_core")

    # The artist without "type beat": people searching the name or an instrumental.
    add(artist, "artist_plain")
    add(f"{artist} instrumental", "artist_plain")
    add(f"{artist} beat", "artist_plain")
    if len(artist.split()) > 1 or len(artist) >= 6:
        add(f"beats like {artist}", "artist_plain")
    for alias in (profile or {}).get("aliases") or []:
        add(f"{alias} type beat", "artist_core")

    is_style = bool(profile) and profile.get("kind") == "style"
    styles = [_style_phrase(style) for style in (profile or {}).get("styles") or []]
    for descriptor in descriptors:
        add(f"{descriptor} {artist} type beat", "artist_core")
        for style in styles[:1]:
            if descriptor not in style.split():
                add(f"{descriptor} {style} beat", "style")
    for index, style in enumerate(styles[:3]):
        add(f"{style} beat", "style")
        if index < 2:
            add(f"{style} instrumental", "style")
        add(f"{artist} {style} type beat", "artist_core")
        if index == 0:
            add(f"{style} type beat", "style")

    # Close artists: a pairing or two, the names alone (people browse by name) and a couple of
    # their type beats. Not "<close artist> instrumental": few search that, and it crowds the list.
    related = [normalize(name) for name in (profile or {}).get("related") or []]
    for name in related[:2]:
        if not is_style:
            add(f"{artist} x {name} type beat", "related")
    for name in related[:3]:
        add(name, "related")
    for name in related[:2]:
        add(f"{name} type beat", "related")
    return out


def researched_tags(profile: dict[str, Any] | None, year: int | None = None) -> list[str]:
    """The artist page's researched tags, strongest first: its checked searches, then its tag
    set (which the page lists strongest first)."""
    year = year or current_year()
    out: list[str] = []
    for tag in [*((profile or {}).get("searches") or []), *((profile or {}).get("curated_tags") or [])]:
        clean = normalize(str(tag).replace("{year}", str(year)))
        if clean and clean not in out:
            out.append(clean)
    return out


# The first researched tags get a small lead when the set is chosen, since without live demand
# numbers most of an artist's type beat tags score about the same.
RESEARCHED_TOP = 10


def researched_rank(profile: dict[str, Any] | None, year: int | None = None) -> dict[str, int]:
    return {tag: index for index, tag in enumerate(researched_tags(profile, year))}


def tag_kind(tag: str, artist_name: str = "", source: str = "") -> str:
    key = normalize(tag)
    artist = normalize(artist_name)
    has_artist = bool(artist) and f" {artist} " in f" {key} "
    if " x " in f" {key} ":
        # "drake x future type beat" is one of the artist's own type beat tags; "future x
        # metro boomin type beat" is a close artist's.
        return KIND_CORE if has_artist else KIND_CROSSOVER
    if source in SONG_SOURCES and not has_artist:
        return KIND_SONG
    if has_artist:
        return KIND_CORE if "type beat" in key else KIND_ARTIST
    if source == "related" or key in known_artist_names() or (key.endswith(" type beat") and key[: -len(" type beat")] in known_artist_names()):
        return KIND_CROSSOVER
    if "type beat" in key:
        # "<something> type beat" from a title or the model: a producer, album or song name.
        tokens = [t for t in key.split() if t not in _FILLER and not re.fullmatch(r"20\d{2}", t)]
        if tokens and all(t in SOUND_WORDS for t in tokens):
            return KIND_SOUND
        return KIND_SONG if source not in ("curated", "custom") else KIND_CROSSOVER
    return KIND_SOUND


# Sources whose tags are a song or album title plus "type beat".
SONG_SOURCES = {"youtube", "spotify", "soundcloud", "youtube_tracks", "spotify_tracks", "soundcloud_tracks", "top_songs"}


def is_type_beat(tag: str) -> bool:
    return "type beat" in normalize(tag)


def lane_tokens(profile: dict[str, Any] | None, query: str = "", artist_name: str = "") -> set[str]:
    """Words that mark a tag as in this beat's lane: the query's sound words, the artist's styles
    and close artists. Used for relevance, and so one-word sound tags aren't treated as filler."""
    words: set[str] = set(query_descriptors(query, artist_name))
    if profile:
        words.update(profile.get("descriptors") or [])
        for phrase in [*(profile.get("styles") or []), *(profile.get("related") or [])]:
            words.update(word for word in normalize(phrase).split() if word not in _FILLER and len(word) > 1)
        if profile.get("kind") == "style":
            words.update(word for word in normalize(profile.get("name")).split() if word not in _FILLER)
    return words


def curated_tokens(profile: dict[str, Any] | None) -> set[str]:
    """Every word in the artist's researched tags and top songs (album and song names, producers)."""
    tokens: set[str] = set()
    for tag in [*((profile or {}).get("curated_tags") or []), *top_song_tags(profile)]:
        tokens.update(word for word in normalize(tag.replace("{year}", "")).split() if word not in _FILLER)
    return tokens


def _plain_song(song: Any) -> str:
    text = unicodedata.normalize("NFD", str(song or ""))
    text = "".join(ch for ch in text if not unicodedata.combining(ch)).lower()
    text = re.sub(r"\s*[(\[].*$", "", text)
    text = re.sub(r"([a-z])!([a-z])", r"\1i\2", text)  # "FE!N" -> "fein"
    text = re.sub(r"['\u2019!.?]", "", text)
    return re.sub(r"[^a-z0-9&$]+", " ", text).strip()


def song_tag(artist_name: str, song: Any) -> str:
    """"Sicko Mode" -> "sicko mode type beat"; a one-word title keeps the artist's name:
    "Passionfruit" by Drake -> "drake passionfruit type beat". Same rule as songTag in seoModel.js."""
    clean = _plain_song(song)
    if not clean or len(clean) > 40:
        return ""
    return f"{clean} type beat" if " " in clean else f"{str(artist_name).lower()} {clean} type beat"


def top_song_tags(profile: dict[str, Any] | None) -> list[str]:
    """The artist's most popular songs as "<song> type beat" tags, best first."""
    out: list[str] = []
    name = (profile or {}).get("name") or ""
    for song in (profile or {}).get("top_songs") or []:
        tag = song_tag(name, song)
        if tag and tag not in out:
            out.append(tag)
    return out


def _template_entry(slug: str, item: dict[str, Any], kind: str, year: int) -> dict[str, Any] | None:
    tags: list[str] = []
    for raw in item.get("template_tags") or []:
        tag = str(raw).replace("{year}", str(year)).strip()
        if tag and tag not in tags:
            tags.append(tag)
    if not tags:
        return None
    return {
        "slug": slug,
        "name": item.get("name") or slug,
        "kind": kind,
        # Sets with hand-researched tags (the indexed tag set pages) are the strongest templates.
        "researched": bool(item.get("curated_tags")),
        "tags": tags,
    }


def tag_templates(year: int | None = None) -> list[dict[str, Any]]:
    """The ready-made tag sets from the tag set pages, for picking in Upload Studio.

    One per artist and style, with the year filled in. Researched sets come first, then the
    other artists, then the other styles, each in the site's own order.
    """
    year = year or current_year()
    entries: list[dict[str, Any]] = []
    for kind_key, kind in (("artists", "artist"), ("styles", "style")):
        for slug, item in _knowledge()[kind_key].items():
            entry = _template_entry(slug, item, kind, year)
            if entry:
                entries.append(entry)
    order = {"artist": 0, "style": 1}
    return sorted(entries, key=lambda e: (not e["researched"], order[e["kind"]]))


def tag_template(slug: str, year: int | None = None) -> dict[str, Any] | None:
    """One template by slug, or None when the site has no such artist or style."""
    key = str(slug or "").strip().lower()
    knowledge = _knowledge()
    year = year or current_year()
    if key in knowledge["artists"]:
        return _template_entry(key, knowledge["artists"][key], "artist", year)
    if key in knowledge["styles"]:
        return _template_entry(key, knowledge["styles"][key], "style", year)
    return None
