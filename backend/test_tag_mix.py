"""Tag runs: variety beyond "<x> type beat", the type beat cap, and the cleanup around them."""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from unittest.mock import patch

import pytest

backend_path = Path(__file__).parent
sys.path.append(str(backend_path))

os.environ.setdefault("MONGO_URL", "mongodb://mock:27017")
os.environ.setdefault("JWT_SECRET_KEY", "mock_secret")
os.environ.setdefault("JWT_ALGORITHM", "HS256")
os.environ.setdefault("JWT_EXPIRATION_MINUTES", "60")
os.environ.setdefault("STRIPE_SECRET_KEY", "mock_stripe")
os.environ.setdefault("STRIPE_PRICE_ID", "mock_price")

with patch("motor.motor_asyncio.AsyncIOMotorClient"), patch("stripe.api_key"):
    from backend import server
from backend.services import tag_metrics, tag_mix


def _type_beat_count(tags):
    return sum("type beat" in t for t in tags)


# ---- the artist knowledge copied from the tag set pages ---------------------------------

@pytest.mark.skipif(shutil.which("node") is None, reason="node is not installed")
def test_knowledge_json_matches_the_tag_set_pages():
    script = backend_path.parent / "frontend" / "scripts" / "export-tag-knowledge.js"
    fresh = subprocess.run(["node", str(script), "--print"], capture_output=True, text=True, check=True).stdout
    saved = tag_mix.KNOWLEDGE_PATH.read_text(encoding="utf-8")
    assert json.loads(fresh) == json.loads(saved), "Run: node frontend/scripts/export-tag-knowledge.js"


def test_resolve_artist():
    assert tag_mix.resolve_artist("drake")[0] == "drake"
    name, profile = tag_mix.resolve_artist("dark drake")
    assert name == "drake" and profile["descriptors"] == ["dark"]
    assert tag_mix.resolve_artist("drizzy")[0] == "drake"
    # Another artist whose name contains a known one keeps their own name and gets no profile.
    assert tag_mix.resolve_artist("yung drake") == ("yung drake", None)
    assert tag_mix.resolve_artist("slayr") == ("slayr", None)


def test_mix_candidates_go_beyond_type_beat():
    tags = [t for t, _ in tag_mix.build_mix_candidates("lil tecca", "lil tecca type beat", year=2026)]
    assert tags[0] == "lil tecca type beat"
    for expected in ("lil tecca", "lil tecca instrumental", "melodic trap beat", "pluggnb instrumental", "lil tjay", "tecca type beat"):
        assert expected in tags
    assert sum("type beat" not in t for t in tags) >= 10


def test_mix_candidates_use_researched_tags_with_the_year():
    tags = [t for t, _ in tag_mix.build_mix_candidates("drake", "drake type beat", year=2026)]
    assert "drake type beat 2026" in tags and "drake iceman type beat" in tags
    assert not any("{year}" in t for t in tags)


def test_unknown_artist_still_gets_plain_and_sound_tags():
    tags = [t for t, _ in tag_mix.build_mix_candidates("slayr", "dark slayr type beat", year=2026)]
    assert {"slayr", "slayr instrumental", "dark slayr type beat"} <= set(tags)


def test_style_query_has_no_style_x_artist_pairings():
    tags = [t for t, _ in tag_mix.build_mix_candidates("trap", "trap type beat", year=2026)]
    assert "trap x future type beat" not in tags and "trap trap type beat" not in tags


# ---- choosing the set -----------------------------------------------------------------------

def _entries(pairs, source=""):
    return [{"tag": t, "score": s, "source": source} for t, s in pairs]


def test_type_beat_tags_are_capped_and_the_rest_is_varied():
    core = [(f"drake song{i} type beat", 90 - i * 0.2) for i in range(30)]
    other = [("drake", 70), ("drake instrumental", 72), ("rnb beat", 66), ("melodic trap beat", 65),
             ("future", 64), ("21 savage instrumental", 63), ("rnb instrumental", 62), ("drake beat", 61)]
    picked = tag_metrics.select_tag_set(_entries(core + other), artist_name="drake")
    assert _type_beat_count(picked) <= max(tag_metrics.TYPE_BEAT_FREE, round(tag_metrics.TYPE_BEAT_SHARE * len(picked)) + 1)
    assert {"drake instrumental", "drake", "rnb beat"} <= set(picked)
    assert tag_metrics.youtube_tags_char_count(picked) <= 500


def test_the_exact_search_goes_first():
    pool = _entries([("free drake type beat", 95), ("drake instrumental", 80), ("drake type beat", 70)])
    assert tag_metrics.select_tag_set(pool, artist_name="drake", anchor="drake type beat")[0] == "drake type beat"


def test_song_title_tags_are_limited():
    songs = _entries([(f"song number {i} type beat", 90) for i in range(10)], source="spotify")
    rest = _entries([("drake type beat", 95), ("drake", 60), ("rnb beat", 60), ("future", 60), ("drake beat", 60)])
    picked = tag_metrics.select_tag_set(songs + rest, artist_name="drake")
    assert sum(t.startswith("song number") for t in picked) <= tag_metrics.SONG_TAG_MAX


def test_only_type_beat_tags_still_fill_some_of_the_space():
    pool = _entries([(f"slayr song{i} type beat", 80 - i) for i in range(20)])
    picked = tag_metrics.select_tag_set(pool, artist_name="slayr")
    assert tag_metrics.TYPE_BEAT_FREE < len(picked) <= tag_metrics.TYPE_BEAT_MAX


# ---- dedupe, scoring and title cleanup ------------------------------------------------------

def test_artist_variants_are_not_merged_into_one_tag():
    keys = {server._tag_semantic_key(t) for t in ("drake type beat", "free drake type beat", "drake instrumental", "drake")}
    assert len(keys) == 4
    assert server._tag_semantic_key("drake type beat 2026") == server._tag_semantic_key("drake type beat 2025")
    assert server._tag_semantic_key("free drake type beat") == server._tag_semantic_key("drake type beat free")
    assert server._tag_semantic_key("drake type beats") == server._tag_semantic_key("drake type beat")


def _relevance(tag, query="drake type beat", artist="drake", beat_tokens=None):
    tokens = {"drake"} if beat_tokens is None else beat_tokens
    return server._score_tag_candidate(tag=tag, query=query, artist_name=artist, beat_tokens=tokens, source="llm")["score"]


def test_type_beat_wording_earns_no_points_on_its_own():
    assert _relevance("drake type beat") - _relevance("drake instrumental") <= 3
    assert _relevance("drake beat") >= _relevance("drake type beat") - 3
    assert _relevance("drake") >= 70  # the bare name is a fair tag, not filler
    lane = {"drake", "rnb", "melodic", "trap"}
    assert _relevance("melodic trap beat", beat_tokens=lane) > _relevance("hard trap beat", beat_tokens=lane)


def test_one_sound_word_with_the_artist_is_kept():
    assert not server._is_generic_artist_modifier_tag("ken carson rage type beat", "ken carson", set())
    assert not server._is_generic_artist_modifier_tag("drake dark type beat", "drake", set())
    assert server._is_generic_artist_modifier_tag("drake dark emotional type beat", "drake", set())


def test_title_candidates_drop_the_producers_beat_name():
    assert server._extract_typebeat_title_candidate('[FREE] Drake Type Beat 2026 - "Gone"', "drake") == "Drake Type Beat"
    assert server._extract_typebeat_title_candidate('Drake x Future Type Beat "Night Drive" | prod. me', "drake") == "Drake x Future Type Beat"


def test_the_exact_search_and_the_plain_artist_tag_both_go_first():
    pool = _entries([("dark ken carson type beat", 60), ("ken carson type beat", 60), ("ken carson", 80),
                     ("rage beat", 79), ("ken carson instrumental", 78)])
    picked = tag_metrics.select_tag_set(pool, artist_name="ken carson", anchor="dark ken carson type beat")
    assert picked[:2] == ["dark ken carson type beat", "ken carson type beat"]
    assert server._tag_anchor("dark ken carson type beat", "ken carson") == "dark ken carson type beat"
    assert server._tag_anchor("ken carson", "ken carson") == "ken carson type beat"


def test_type_beat_slots_go_to_the_artist_first():
    others = _entries([(f"producer{i} type beat", 95) for i in range(10)], source="curated")
    own = _entries([("drake type beat", 70), ("free drake type beat", 70), ("drake x future type beat", 70),
                    ("drake", 60), ("rnb beat", 60), ("drake instrumental", 60)])
    picked = tag_metrics.select_tag_set(others + own, artist_name="drake")
    assert sum(t.startswith("producer") for t in picked) <= tag_metrics.OTHER_TYPE_BEAT_MAX
    assert {"free drake type beat", "drake x future type beat"} <= set(picked)
    assert tag_mix.tag_kind("drake x future type beat", "drake") == tag_mix.KIND_CORE


def test_researched_searches_come_first():
    _, profile = tag_mix.resolve_artist("drake")
    tags = tag_mix.researched_tags(profile, 2026)
    assert tags[0] == "drake type beat" and "drake type beat 2026" in tags[:3]


def test_the_tag_route_runs_generate_tags():
    routes = {route.path: route.endpoint for route in server.api_router.routes if hasattr(route, "endpoint")}
    assert routes["/api/tags/generate"] is server.generate_tags


# ---- the artist's top songs ------------------------------------------------------------------

def test_song_tags_follow_the_landing_page_style():
    assert tag_mix.song_tag("Travis Scott", "SICKO MODE") == "sicko mode type beat"
    assert tag_mix.song_tag("Travis Scott", "FE!N") == "travis scott fein type beat"
    assert tag_mix.song_tag("Drake", "Passionfruit") == "drake passionfruit type beat"
    assert tag_mix.song_tag("Drake", "God's Plan") == "gods plan type beat"
    assert tag_mix.song_tag("Bad Bunny", "DÁKITI") == "bad bunny dakiti type beat"
    assert tag_mix.song_tag("Aitch", "RMB (Ring My Bell)") == "aitch rmb type beat"
    assert tag_mix.song_tag("X", "a" * 45 + " b") == ""


def test_every_artist_has_top_songs():
    profiles = tag_mix._knowledge()["artists"]
    assert all(item.get("top_songs") for item in profiles.values())
    assert tag_mix.top_song_tags(tag_mix.find_profile("travis scott"))[0] == "sicko mode type beat"


def test_top_songs_make_the_set_with_room_for_an_album():
    songs = _entries([("sicko mode type beat", 80), ("highest in the room type beat", 79), ("travis scott fein type beat", 78)], source="top_songs")
    albums = _entries([("utopia type beat", 77), ("astroworld type beat", 76)], source="curated")
    rest = albums + _entries([("travis scott type beat", 95), ("free travis scott type beat", 90), ("travis scott", 70), ("travis scott instrumental", 68), ("rage beat", 60),
                     ("dark trap beat", 62), ("travis scott x don toliver", 66), ("psychedelic trap", 58), ("cactus jack", 61),
                     ("travis scott beat", 64), ("don toliver instrumental", 57), ("hard trap instrumental", 55)])
    picked = tag_metrics.select_tag_set(songs + rest, artist_name="travis scott")
    assert {"sicko mode type beat", "highest in the room type beat", "utopia type beat"} <= set(picked)
    assert tag_metrics.youtube_tags_char_count(picked) <= 500
