"""Every figure, against a small set of deals with the sums worked out by hand."""

import pytest


@pytest.fixture
def hand(api, set_time):
    """Today is Dec 23, 2026.

    Open:  A New 1000, B Qualified 2000, C Proposal 3000 at 55%, D Negotiation 4000,
           L 100 (won, then reopened to New), M 200 (reached Proposal, back to New)
    Won:   E 10000 today, F 5000 Nov 30, G 7000 Nov 1, H 9000 Jan 15, I 8000 Dec 31 2025
    Lost:  J 6000 (New straight to Negotiation, then lost), K 500 (added as Lost)
    """
    set_time("2026-12-23T12:00:00")
    org = api.organization()["id"]

    def add(name, value, stage="New", **fields):
        return api.deal(name, org, value=value, stage=stage, **fields)["id"]

    def move(deal, stage):
        api.post(f"/deals/{deal}/move", stage=stage, before_id=None)

    add("A", 1000)
    add("B", 2000, "Qualified")
    add("C", 3000, "Proposal", probability=55)
    add("D", 4000, "Negotiation")
    add("E", 10000, "Won")
    add("F", 5000, "Won", close_date="2026-11-30")
    add("G", 7000, "Won", close_date="2026-11-01")
    add("H", 9000, "Won", close_date="2026-01-15")
    add("I", 8000, "Won", close_date="2025-12-31")
    lost = add("J", 6000)
    move(lost, "Negotiation")
    move(lost, "Lost")
    add("K", 500, "Lost")
    reopened = add("L", 100)
    move(reopened, "Won")
    move(reopened, "New")
    back = add("M", 200)
    move(back, "Proposal")
    move(back, "New")
    return api


def test_headline_figures(hand):
    data = hand.get("/dashboard")
    assert (data["this_month"]["revenue"], data["this_month"]["count"]) == (10000, 1)
    assert (data["last_month"]["revenue"], data["last_month"]["count"]) == (12000, 2)
    # 100 + 500 + 1650 + 3000 + 10 + 20
    assert data["open"] == {"count": 6, "value": 10300, "expected": 5280}


def test_open_pipeline_by_stage(hand):
    assert hand.get("/dashboard")["pipeline"] == [
        {"stage": "New", "count": 3, "value": 1300, "expected": 130},
        {"stage": "Qualified", "count": 1, "value": 2000, "expected": 500},
        {"stage": "Proposal", "count": 1, "value": 3000, "expected": 1650},
        {"stage": "Negotiation", "count": 1, "value": 4000, "expected": 3000},
    ]


def test_months_include_the_empty_ones(hand):
    months = hand.get("/dashboard")["months"]
    assert [m["month"] for m in months] == [f"2026-{n:02}" for n in range(1, 13)]
    won = {m["month"]: (m["revenue"], m["count"]) for m in months if m["count"]}
    assert won == {"2026-01": (9000, 1), "2026-11": (12000, 2), "2026-12": (10000, 1)}
    assert months[1] == {"month": "2026-02", "revenue": 0, "count": 0}


def test_funnel_counts_skipped_lost_reopened_and_added_as_lost(hand):
    # Won deals come to 39000 and count at every stage, whenever they were won
    assert hand.get("/dashboard")["funnel"] == [
        {"stage": "New", "count": 13, "value": 55800},  # everything
        {"stage": "Qualified", "count": 10, "value": 54200},  # B C D J M
        {"stage": "Proposal", "count": 9, "value": 52200},  # C D J M
        {"stage": "Negotiation", "count": 7, "value": 49000},  # D J
        {"stage": "Won", "count": 5, "value": 39000},
    ]


def test_expected_revenue_rounds_halves_up_once(api):
    org = api.organization()["id"]
    for _ in range(3):
        api.deal(organization_id=org, value=5)
    assert api.get("/dashboard")["open"]["expected"] == 2


def test_an_empty_app(api, set_time):
    set_time("2027-01-05T12:00:00")
    data = api.get("/dashboard")
    assert data["open"] == {"count": 0, "value": 0, "expected": 0}
    assert data["months"][0]["month"] == "2026-02"
    assert data["this_month"] == {"month": "2027-01", "revenue": 0, "count": 0}
    assert [level["value"] for level in data["funnel"]] == [0] * 5
    assert data["follow_ups"] == data["recent"] == []


def test_follow_ups_not_done_earliest_first(api, set_time):
    set_time("2026-12-23T12:00:00")
    contact = api.contact("Ada")["id"]
    deal = api.deal("Vans", contact_id=contact)["id"]
    api.activity("Coming", contact_id=contact, follow_up_date="2027-01-04")
    api.activity("Overdue", deal_id=deal, follow_up_date="2026-12-01")
    api.activity("Finished", contact_id=contact, follow_up_date="2026-12-02", done=True)
    api.activity("No follow-up", contact_id=contact)
    api.activity("Today", contact_id=contact, follow_up_date="2026-12-23")

    items = api.get("/dashboard")["follow_ups"]
    assert [i["description"] for i in items] == ["Overdue", "Today", "Coming"]
    # A deal's follow-up names its main contact too
    assert (items[0]["contact_name"], items[0]["deal_name"]) == ("Ada", "Vans")
    assert (items[1]["contact_name"], items[1]["deal_name"]) == ("Ada", None)


def test_recent_activity_is_the_latest_ten(api, set_time):
    set_time("2026-12-23T12:00:00")
    contact = api.contact()["id"]
    deal = api.deal(contact_id=contact)["id"]
    for day in range(1, 13):
        api.activity(f"Day {day}", contact_id=contact, happened_at=f"2026-12-{day:02}T09:00:00Z")
    api.patch(f"/deals/{deal}", stage="Qualified")

    recent = api.get("/dashboard")["recent"]
    assert [r["description"] for r in recent] == ["Moved from New to Qualified"] + [
        f"Day {day}" for day in range(12, 3, -1)
    ]
