"""Tag run quality ratings (good / fair / bad) and admin growth board."""

from __future__ import annotations

import os
import sys
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

os.environ.setdefault("MONGO_URL", "mongodb://mock-mongo:27017/testdb")
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key-long-enough")
os.environ.setdefault("JWT_ALGORITHM", "HS256")
os.environ.setdefault("JWT_EXPIRATION_MINUTES", "60")

backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

with patch("motor.motor_asyncio.AsyncIOMotorClient"):
    import server

from fastapi import HTTPException
from pydantic import ValidationError

try:
    from backend.services import growth_metrics as growth
except ImportError:
    from services import growth_metrics as growth


class _UpdateResult:
    modified_count = 1


@pytest.mark.asyncio
async def test_rate_tag_quality_saves_rating_and_mirrors_bad_to_inbox():
    db = MagicMock()
    db.tag_generations.find_one = AsyncMock(
        side_effect=[
            {"id": "run-1", "query": "drake type beat"},
            {
                "id": "run-1",
                "user_id": "u1",
                "query": "drake type beat",
                "tags": ["drake type beat"],
                "scored_tags": [],
                "feedback_summary": {},
                "quality_rating": "bad",
                "quality_rated_at": "2026-12-06T00:00:00+00:00",
                "created_at": "2026-12-06T00:00:00+00:00",
            },
        ]
    )
    db.tag_generations.update_one = AsyncMock(return_value=_UpdateResult())
    db.feedback.update_one = AsyncMock()
    server._action_rate_limit_buckets.pop("tag_quality:u1", None)

    with patch.object(server, "db", db):
        result = await server.rate_tag_quality(
            "run-1",
            server.TagQualityRequest(rating="bad"),
            {"id": "u1", "username": "producer"},
        )

    assert result.quality_rating == "bad"
    set_fields = db.tag_generations.update_one.await_args.args[1]["$set"]
    assert set_fields["quality_rating"] == "bad"
    assert set_fields["quality_user_id"] == "u1"
    feedback = db.feedback.update_one.await_args
    assert feedback.args[0] == {"_id": "tag-quality:run-1"}
    assert feedback.kwargs["upsert"] is True
    assert feedback.args[1]["$setOnInsert"]["source"] == "tag_quality"
    assert feedback.args[1]["$setOnInsert"]["kind"] == "bug"


@pytest.mark.asyncio
async def test_rate_tag_quality_requires_owner_and_valid_rating():
    db = MagicMock()
    db.tag_generations.find_one = AsyncMock(return_value=None)
    server._action_rate_limit_buckets.pop("tag_quality:u1", None)
    with patch.object(server, "db", db):
        with pytest.raises(HTTPException) as err:
            await server.rate_tag_quality("missing", server.TagQualityRequest(rating="good"), {"id": "u1"})
        assert err.value.status_code == 404
    with pytest.raises(ValidationError):
        server.TagQualityRequest(rating="excellent")


@pytest.mark.asyncio
async def test_admin_growth_requires_admin_and_returns_report():
    with patch.object(server, "_is_admin_user", return_value=False):
        with pytest.raises(HTTPException) as err:
            await server.get_admin_growth({"id": "u1"})
        assert err.value.status_code == 403

    report = {
        "today": {"dau": 3},
        "suggestions": ["Keep collecting ratings"],
        "quality_7d": {"good": 1, "fair": 0, "bad": 0},
        "recent_ratings": [],
        "trend_7d": [],
        "yesterday": {},
        "week_ago": {},
        "quality_28d": {},
        "as_of": datetime.now(timezone.utc).isoformat(),
    }
    with patch.object(server, "_is_admin_user", return_value=True), patch.object(
        server.growth_metrics_service, "build_growth_report", AsyncMock(return_value=report)
    ), patch.object(
        server.last_seen_service, "build_visits_report", AsyncMock(return_value={"today": {"visitors": 2}})
    ):
        result = await server.get_admin_growth({"id": "admin"})
    assert result["today"]["dau"] == 3
    assert result["suggestions"]
    assert result["visits"]["today"]["visitors"] == 2


def test_improvement_suggestions_flag_bad_ratings_and_upload_gap():
    tips = growth.improvement_suggestions(
        today={"dau": 10, "tag_runs": 12, "uploads": 0},
        week_ago={"dau": 20},
        quality={"good": 1, "fair": 2, "bad": 5},
        recent=[{"feedback_summary": {"removed_count": 12}, "quality_rating": "bad"}],
    )
    joined = " ".join(tips)
    assert "DAU is down" in joined
    assert "not uploading" in joined
    assert "Bad" in joined
