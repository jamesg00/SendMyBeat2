"""Gifted plan time, the launch week and the 7-day streak reward (services/rewards.py)."""
import os
import sys
from datetime import date, datetime, timedelta, timezone

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services import rewards  # noqa: E402

NOW = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)


def test_a_gift_counts_until_it_ends():
    doc = {"comp_plan": "plus", "comp_until": (NOW + timedelta(days=1)).isoformat()}
    assert rewards.active_comp_plan(doc, NOW) == "plus"
    assert rewards.active_comp_plan(doc, NOW + timedelta(days=2)) is None
    assert rewards.active_comp_plan({"comp_plan": "gold", "comp_until": doc["comp_until"]}, NOW) is None
    assert rewards.active_comp_plan(None, NOW) is None


def test_grants_stack_and_keep_the_higher_plan():
    first = rewards.grant_fields(None, "max", 7, "beat_battle", NOW)
    assert first["comp_plan"] == "max"
    assert first["comp_until"] == (NOW + timedelta(days=7)).isoformat()
    # A streak Plus day during a Pro week: still Pro, one day longer.
    second = rewards.grant_fields(first, "plus", 1, "streak", NOW)
    assert second["comp_plan"] == "max"
    assert second["comp_until"] == (NOW + timedelta(days=8)).isoformat()
    assert second["comp_source"] == "streak"


def test_an_ended_gift_starts_fresh_from_now():
    ended = {"comp_plan": "max", "comp_until": (NOW - timedelta(days=3)).isoformat()}
    fields = rewards.grant_fields(ended, "plus", 7, "launch_week", NOW)
    assert fields["comp_plan"] == "plus"
    assert fields["comp_until"] == (NOW + timedelta(days=7)).isoformat()


def test_grant_rejects_bad_input():
    for plan, days in (("gold", 7), ("plus", 0), ("plus", 400)):
        try:
            rewards.grant_fields(None, plan, days, "admin", NOW)
        except ValueError:
            continue
        raise AssertionError(f"{plan} {days} should be refused")
    assert rewards.grant_fields(None, "plus", 1, "made-up", NOW)["comp_source"] == "admin"


def test_better_plan():
    assert rewards.better_plan("free", "plus") == "plus"
    assert rewards.better_plan("max", "plus") == "max"
    assert rewards.better_plan("plus", "plus") == "plus"


def test_streak_counts_consecutive_days_and_resets_after_a_gap():
    today = date(2026, 12, 1)
    assert rewards.next_streak({}, today) == {"days": 1, "last_day": "2026-12-01", "reward_due": False}
    doc = {"use_streak_days": 3, "use_streak_last_day": "2026-11-30"}
    assert rewards.next_streak(doc, today)["days"] == 4
    assert rewards.next_streak({"use_streak_days": 3, "use_streak_last_day": "2026-12-01"}, today) is None
    assert rewards.next_streak({"use_streak_days": 9, "use_streak_last_day": "2026-11-28"}, today)["days"] == 1


def test_every_seventh_day_in_a_row_is_due_a_reward():
    today = date(2026, 12, 1)
    due = [n + 1 for n in range(0, 21) if rewards.next_streak(
        {"use_streak_days": n, "use_streak_last_day": "2026-11-30"}, today)["reward_due"]]
    assert due == [7, 14, 21]


def test_streak_summary_shows_zero_once_a_day_was_missed():
    today = date(2026, 12, 1)
    live = rewards.streak_summary({"use_streak_days": 3, "use_streak_last_day": "2026-11-30"}, today, eligible=True)
    assert live["days"] == 3 and live["next_reward_in"] == 4 and live["eligible"] is True
    broken = rewards.streak_summary({"use_streak_days": 5, "use_streak_last_day": "2026-11-28"}, today, eligible=True)
    assert broken["days"] == 0 and broken["next_reward_in"] == 7
    just_paid = rewards.streak_summary({"use_streak_days": 7, "use_streak_last_day": "2026-12-01"}, today, eligible=False)
    assert just_paid["next_reward_in"] == 7 and just_paid["eligible"] is False
