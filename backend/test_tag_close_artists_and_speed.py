"""A tag run stays about the artist searched (close artists once each), and the speed-ups around
it: shared free-page results, one cache query per scoring pass, and jobs that start at once."""
import asyncio
import logging
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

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
from backend.services.background_jobs import BackgroundJobService

# The tags a real free run for "che type beat" picked (Dec 17), plus the close-artist tags around them.
CHE_RUN = [
    "che type beat", "che type beat free for profit", "che x prettifun type beat", "che x osamason type beat",
    "che rage type beat", "osamason che nettspend type beat", "che experimental type beat", "osamason type beat",
    "che cutthroat type beat", "osamason", "prettifun type beat", "nettspend", "osama son type beat",
    "free che type beat", "che glitch type beat", "che hard type beat", "rage beat", "experimental beat", "xaviersobased",
]


def _che_set():
    name, profile = tag_mix.resolve_artist("che")
    entries = [{"tag": tag, "score": 90 - i, "source": "llm"} for i, tag in enumerate(CHE_RUN)]
    others = tag_mix.other_artist_names(name, profile)
    return tag_metrics.select_tag_set(entries, artist_name=name, anchor="che type beat", other_artists=others), others


def test_a_close_artist_appears_once_in_a_che_run():
    tags, others = _che_set()
    osamason = [t for t in tags if "osamason" in tag_mix.artists_named_in(t, others)]
    assert osamason == ["che x osamason type beat"]  # the pairing, not "osamason type beat" or the name alone
    assert "osamason che nettspend type beat" not in tags  # two other artists in one tag
    for artist in ("prettifun", "nettspend", "xaviersobased"):
        assert sum(artist in tag_mix.artists_named_in(t, others) for t in tags) <= 1
    assert tags[0] == "che type beat"
    assert sum("che" in t.split() for t in tags) >= 8


def test_without_the_limit_the_old_mix_is_unchanged():
    name, _ = tag_mix.resolve_artist("che")
    entries = [{"tag": tag, "score": 90 - i, "source": "llm"} for i, tag in enumerate(CHE_RUN)]
    tags = tag_metrics.select_tag_set(entries, artist_name=name, anchor="che type beat")
    assert "che x osamason type beat" in tags and "osamason" in tags


def test_other_artist_names_leave_out_the_artist_searched():
    name, profile = tag_mix.resolve_artist("osamason")
    names = tag_mix.other_artist_names(name, profile)
    assert "osamason" not in names and "osama son" not in names
    assert names.get("che") == "che"
    # A name counts only where the tag is about an artist.
    drake = tag_mix.other_artist_names("drake", None)
    assert tag_mix.artists_named_in("future bass beat", drake) == set()
    assert tag_mix.artists_named_in("drake x future type beat", drake) == {"future"}


class _FreeCache:
    def __init__(self):
        self.docs = {}

    async def find_one(self, query, projection=None):
        doc = self.docs.get(query["query_key"])
        return dict(doc) if doc else None

    async def update_one(self, query, update, upsert=False):
        self.docs[query["query_key"]] = dict(update["$set"])


@pytest.mark.asyncio
async def test_the_free_page_reuses_a_recent_run_for_the_same_search():
    from test_signup_paths import FakeFreeUses, fake_request

    class _Db(dict):
        __getattr__ = dict.__getitem__

    db = _Db(free_tag_uses=FakeFreeUses(), free_tag_result_cache=_FreeCache())
    result = SimpleNamespace(query="che type beat", tags=["che type beat", "free che type beat"], scored_tags=[{"tag": "che type beat", "score": 80}])
    with patch.object(server, "db", db), \
         patch.object(server, "FREE_TAG_RUNS_PER_DAY", 3), \
         patch.object(server, "_check_rate_limit_persistent", AsyncMock()), \
         patch.object(server, "generate_tags", AsyncMock(return_value=result)) as gen:
        first = await server.free_tag_generate(server.FreeTagRequest(query="che type beat", visitor_id="visitor_aaaaaa"), fake_request("203.0.113.1"))
        second = await server.free_tag_generate(server.FreeTagRequest(query="Che  type beat", visitor_id="visitor_bbbbbb"), fake_request("203.0.113.2"))
    assert gen.await_count == 1
    assert second["tags"] == first["tags"] and second["scored_tags"] == first["scored_tags"]
    assert second["runs_left"] == 2  # still one of their runs

    # Past the cache's lifetime, a fresh run.
    db.free_tag_result_cache.docs["che type beat"]["stored_at"] = datetime.now(timezone.utc) - timedelta(days=2)
    with patch.object(server, "db", db), \
         patch.object(server, "_check_rate_limit_persistent", AsyncMock()), \
         patch.object(server, "generate_tags", AsyncMock(return_value=result)) as gen:
        await server.free_tag_generate(server.FreeTagRequest(query="che type beat", visitor_id="visitor_cccccc"), fake_request("203.0.113.3"))
    assert gen.await_count == 1


@pytest.mark.asyncio
async def test_scoring_reads_the_metrics_cache_in_one_query():
    fresh = datetime.now(timezone.utc).isoformat()
    cache = MagicMock()
    cache.find = MagicMock(return_value=SimpleNamespace(to_list=AsyncMock(return_value=[
        {"tag_key": "che type beat", "metrics": {"tag": "che type beat", "total_results": 1000, "searched": True}, "fetched_at": fresh},
    ])))
    cache.find_one = AsyncMock(side_effect=AssertionError("one query, not one per tag"))
    db = {tag_metrics.TAG_KEYWORD_CACHE_COLLECTION: cache}
    scored, stats = await tag_metrics.score_tags_with_youtube_proxy(
        youtube=None,
        db=db,
        tags_with_sources=[("che type beat", "curated"), ("che rage type beat", "curated"), ("che", "artist_plain")],
        query="che type beat",
        artist_name="che",
        beat_tokens={"che"},
        relevance_scorer=lambda **kw: {"score": 80, "reason": "test"},
    )
    assert cache.find.call_count == 1
    assert stats["cache_hits"] == 1 and len(scored) == 3


@pytest.mark.asyncio
async def test_a_queued_job_wakes_an_idle_worker_at_once():
    jobs = MagicMock()
    jobs.insert_one = AsyncMock()
    service = BackgroundJobService(db=SimpleNamespace(upload_jobs=jobs), logger=logging.getLogger("test"), poll_interval_seconds=30, stale_after_seconds=600)
    waiter = asyncio.create_task(service._wait_for_work())
    await asyncio.sleep(0)
    await service.create_job(current_user={"id": "u1"}, job_type="tag_generation", payload={})
    await asyncio.wait_for(waiter, timeout=1)  # well before the 30 second poll
