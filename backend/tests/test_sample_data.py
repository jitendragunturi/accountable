"""The sample data has everything the spec lists, whatever day it is created."""

from collections import Counter
from datetime import date, timedelta

import pytest
from sqlalchemy import select

from backend import clock
from backend.main import create_app
from backend.stages import OPEN_STAGES, STAGES, USUAL_PROBABILITY
from backend.tables import activities, contacts, deals, organizations, stage_changes

# A normal day, the first minutes of a month, the end of a year, a leap day
MOMENTS = [
    "2026-12-23T12:00:00",
    "2027-03-01T00:05:00",
    "2026-12-31T23:55:00",
    "2028-02-29T12:00:00",
]


@pytest.fixture(params=MOMENTS)
def data(request, set_time, tmp_path):
    set_time(request.param)
    app = create_app(tmp_path / "sample.db")
    with app.state.engine.connect() as conn:
        yield {
            table.name: [dict(row) for row in conn.execute(select(table)).mappings()]
            for table in (organizations, contacts, deals, activities, stage_changes)
        }


def month(day: date) -> tuple[int, int]:
    return day.year, day.month


def test_sizes(data):
    assert len(data["organizations"]) == 25
    assert len({o["industry"] for o in data["organizations"]}) == 8
    assert (len(data["contacts"]), len(data["deals"]), len(data["activities"])) == (60, 70, 180)
    assert all(c["email"].endswith("@example.com") for c in data["contacts"])


def test_a_won_deal_in_each_of_the_last_12_months(data):
    today = clock.today()
    won = [d["closed_on"] for d in data["deals"] if d["stage"] == "Won"]
    expected = set()
    year, this_month = month(today)
    for back in range(12):
        index = year * 12 + this_month - 1 - back
        expected.add((index // 12, index % 12 + 1))
    assert expected <= {month(day) for day in won}
    assert all(day <= today for day in won)
    assert any(d["stage"] == "Lost" for d in data["deals"])


def test_every_stage_and_status(data):
    assert {d["stage"] for d in data["deals"]} == set(STAGES)
    assert {c["status"] for c in data["contacts"]} == {"Lead", "Qualified", "Customer"}


def test_open_deals_late_and_coming(data):
    today = clock.today()
    dates = [d["expected_close_date"] for d in data["deals"] if d["stage"] in OPEN_STAGES]
    assert sum(day < today for day in dates) in (4, 5)
    coming = [(day - today).days for day in dates if day >= today]
    assert max(coming) <= 92
    assert any(days <= 30 for days in coming)
    assert any(31 <= days <= 60 for days in coming)
    assert any(days > 60 for days in coming)


def test_follow_ups_overdue_today_and_coming(data):
    today = clock.today()
    due = [
        a["follow_up_date"] for a in data["activities"] if a["follow_up_date"] and not a["done"]
    ]
    assert any(day < today for day in due)
    assert today in due
    assert any(today < day <= today + timedelta(days=14) for day in due)


def test_history_matches_each_deal(data):
    history = {}
    for change in sorted(data["stage_changes"], key=lambda c: (c["changed_at"], c["id"])):
        history.setdefault(change["deal_id"], []).append(change)
    for deal in data["deals"]:
        steps = history.get(deal["id"], [])
        if deal["stage"] == "New":
            assert steps == []
            continue
        assert steps[0]["from_stage"] == "New"
        assert steps[-1]["to_stage"] == deal["stage"]
        for earlier, later in zip(steps, steps[1:], strict=False):
            assert earlier["to_stage"] == later["from_stage"]
        reached = ["New"] + [s["to_stage"] for s in steps if s["to_stage"] in OPEN_STAGES]
        assert deal["furthest_stage"] == max(reached, key=OPEN_STAGES.index)


def test_records_obey_the_rules(data):
    now = clock.now_utc()
    assert all(a["happened_at"] <= now for a in data["activities"])
    assert all(c["changed_at"] <= now for c in data["stage_changes"])
    by_id = {c["id"]: c for c in data["contacts"]}
    for deal in data["deals"]:
        assert deal["probability"] == USUAL_PROBABILITY[deal["stage"]]
        assert (deal["closed_on"] is None) == (deal["stage"] in OPEN_STAGES)
        if deal["contact_id"]:
            contact = by_id[deal["contact_id"]]
            assert contact["organization_id"] == deal["organization_id"]
            if deal["stage"] == "Won":
                assert contact["status"] == "Customer"
    for stage, count in Counter(d["stage"] for d in data["deals"]).items():
        places = sorted(d["position"] for d in data["deals"] if d["stage"] == stage)
        assert places == list(range(count))
