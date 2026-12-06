"""Revenue funnel metrics on the admin Growth page."""
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest

from backend.services import growth_metrics as growth


class FakeCursor:
    def __init__(self, rows):
        self._rows = rows

    def __aiter__(self):
        self._i = 0
        return self

    async def __anext__(self):
        if self._i >= len(self._rows):
            raise StopAsyncIteration
        row = self._rows[self._i]
        self._i += 1
        return row


@pytest.mark.asyncio
async def test_funnel_window_counts_and_targets():
    db = MagicMock()
    db.users.count_documents = AsyncMock(side_effect=[12, 3, 1])  # signups, plus, pro
    db.upload_jobs.distinct = AsyncMock(return_value=["a", "b", "c", "d"])
    db.upload_jobs.aggregate = MagicMock(return_value=FakeCursor([{"n": 2}]))

    out = await growth.funnel_window(db, since_day="2026-12-01", days=7)

    assert out["signups"] == 12
    assert out["uploaders"] == 4
    assert out["first_uploaders"] == 2
    assert out["plus"] == 3
    assert out["pro"] == 1
    assert out["paid"] == 4
    assert out["signup_to_upload_pct"] == 33.3
    assert out["est_mrr_usd"] == 25.0  # 3*5 + 1*10
    assert out["payers_for_5k_mrr"] == 769
    assert out["payers_for_25k_mrr"] == 3846


def test_funnel_suggestions_push_post_upload_plus():
    tips = growth.improvement_suggestions(
        today={"dau": 5, "tag_runs": 5, "uploads": 1},
        week_ago={"dau": 5},
        quality={"good": 2, "fair": 0, "bad": 0},
        recent=[],
        funnel_7d={
            "signups": 20,
            "uploaders": 2,
            "signup_to_upload_pct": 10.0,
            "paid": 0,
            "est_mrr_usd": 0,
            "payers_for_5k_mrr": 769,
        },
    )
    joined = " ".join(tips)
    assert "uploaded in 7 days" in joined
    assert "first successful upload" in joined or "Plus" in joined


def test_utc_day_stable():
    assert growth.utc_day(datetime(2026, 12, 6, 15, 0, tzinfo=timezone.utc)) == "2026-12-06"
