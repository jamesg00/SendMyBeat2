"""Channel analytics tips carry what they mean and an example, without breaking older app builds."""

import sys
from pathlib import Path

sys.path.append(str(Path(__file__).parent))

from services.channel_insights import explain_insights, explain_item  # noqa: E402


def test_an_explained_tip_keeps_all_three_parts():
    item = explain_item({
        "point": "Add FREE to every title",
        "detail": "Your 3 titles with FREE averaged 210 views, the rest 60.",
        "example": "FREE Uzi Type Beat - \"Neon\"",
    })
    assert item == {
        "point": "Add FREE to every title",
        "detail": "Your 3 titles with FREE averaged 210 views, the rest 60.",
        "example": "FREE Uzi Type Beat - \"Neon\"",
    }


def test_lists_stay_plain_headlines_for_older_app_builds():
    insights = explain_insights({
        "what_works": [{"point": "FREE gets clicks", "detail": "Why", "example": "How"}],
        "critical_issues": ["Random codes ruin readability"],
        "growth_roadmap": "Hit 150 avg views.",
    })
    assert insights["what_works"] == ["FREE gets clicks"]
    assert insights["critical_issues"] == ["Random codes ruin readability"]
    assert insights["growth_roadmap"] == "Hit 150 avg views."
    assert insights["explained"]["what_works"] == [{"point": "FREE gets clicks", "detail": "Why", "example": "How"}]
    # Nothing to explain for an old-style list, so the client falls back to the headline.
    assert "critical_issues" not in insights["explained"]


def test_junk_items_are_dropped_and_lists_capped():
    insights = explain_insights({
        "immediate_actions": [None, 3, "", {"detail": "Only a detail"}] + [f"Step {n}" for n in range(10)],
    })
    assert insights["immediate_actions"][0] == "Only a detail"
    assert len(insights["immediate_actions"]) == 6


def test_whitespace_is_collapsed_and_long_text_trimmed():
    item = explain_item({"point": "  Use   two artists \n max ", "detail": "x" * 1000, "example": ""})
    assert item["point"] == "Use two artists max"
    assert len(item["detail"]) <= 420


def test_non_dict_insights_give_an_empty_report():
    assert explain_insights(None) == {}
