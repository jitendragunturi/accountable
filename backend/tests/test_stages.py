"""The stage rules, checked the same way through adding, editing and moving."""

import pytest

USUAL = {"New": 10, "Qualified": 25, "Proposal": 50, "Negotiation": 75, "Won": 100, "Lost": 0}


@pytest.fixture(autouse=True)
def today(set_time):
    set_time("2026-12-23T12:00:00")


def by_adding(api, stage):
    return api.deal(stage=stage)


def by_editing(api, stage):
    deal = api.deal(stage="New" if stage != "New" else "Qualified")
    return api.patch(f"/deals/{deal['id']}", stage=stage)


def by_moving(api, stage):
    deal = api.deal(stage="New" if stage != "New" else "Qualified")
    return api.post(f"/deals/{deal['id']}/move", stage=stage, before_id=None)


ROUTES = [by_adding, by_editing, by_moving]


@pytest.mark.parametrize("route", ROUTES)
@pytest.mark.parametrize("stage", USUAL)
def test_each_stage_has_its_usual_probability(api, route, stage):
    deal = route(api, stage)
    assert (deal["stage"], deal["probability"]) == (stage, USUAL[stage])


@pytest.mark.parametrize("route", ROUTES)
@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closing_sets_todays_date(api, route, stage):
    assert route(api, stage)["close_date"] == "2026-12-23"


@pytest.mark.parametrize("route", ROUTES)
def test_winning_makes_the_main_contact_a_customer(api, route):
    contact = api.contact()["id"]
    if route is by_adding:
        api.deal(stage="Won", contact_id=contact)
    else:
        deal = api.deal(contact_id=contact)
        if route is by_editing:
            api.patch(f"/deals/{deal['id']}", stage="Won")
        else:
            api.post(f"/deals/{deal['id']}/move", stage="Won", before_id=None)
    assert api.get(f"/contacts/{contact}")["status"] == "Customer"


def test_a_contact_chosen_while_winning_becomes_the_customer(api):
    first, second = api.contact("First")["id"], api.contact("Second")["id"]
    deal = api.deal(contact_id=first)
    api.patch(f"/deals/{deal['id']}", stage="Won", contact_id=second)
    assert api.get(f"/contacts/{first}")["status"] == "Lead"
    assert api.get(f"/contacts/{second}")["status"] == "Customer"


def test_reopening_does_not_undo_the_customer(api):
    contact = api.contact()["id"]
    deal = api.deal(contact_id=contact, stage="Won")
    api.patch(f"/deals/{deal['id']}", stage="Proposal")
    assert api.get(f"/contacts/{contact}")["status"] == "Customer"


def test_a_probability_set_by_hand_is_kept_until_the_stage_changes(api):
    deal = api.deal(probability=33)
    assert deal["probability"] == 33
    path = f"/deals/{deal['id']}"
    assert api.patch(path, name="Renamed")["probability"] == 33
    assert api.post(f"{path}/move", stage="New", before_id=None)["probability"] == 33
    assert api.patch(path, stage="Proposal")["probability"] == 50
    assert api.patch(path, probability=60)["probability"] == 60
    assert api.patch(path, stage="Negotiation", probability=80)["probability"] == 80


def test_a_closed_deals_probability_is_fixed(api):
    won = api.deal(stage="Won", probability=40)
    assert won["probability"] == 100
    assert api.patch(f"/deals/{won['id']}", probability=40)["probability"] == 100
    lost = api.patch(f"/deals/{won['id']}", stage="Lost", probability=40)
    assert lost["probability"] == 0


@pytest.mark.parametrize("closing", ["Won", "Lost"])
def test_reopening_brings_back_the_expected_date(api, closing):
    deal = api.deal(close_date="2027-02-01")
    path = f"/deals/{deal['id']}"
    closed = api.patch(path, stage=closing)
    assert (closed["close_date"], closed["expected_close_date"]) == ("2026-12-23", "2027-02-01")
    reopened = api.post(f"{path}/move", stage="Proposal", before_id=None)
    assert (reopened["close_date"], reopened["probability"]) == ("2027-02-01", 50)


def test_a_date_entered_while_reopening_is_used(api):
    deal = api.deal(stage="Won")
    saved = api.patch(f"/deals/{deal['id']}", stage="New", close_date="2027-03-01")
    assert saved["close_date"] == "2027-03-01"


def test_moving_between_won_and_lost_sets_today_again(api):
    deal = api.deal(stage="Won", close_date="2026-10-05")
    assert deal["close_date"] == "2026-10-05"
    moved = api.post(f"/deals/{deal['id']}/move", stage="Lost", before_id=None)
    assert moved["close_date"] == "2026-12-23"


def test_a_close_date_can_be_corrected_but_not_to_the_future(api):
    path = f"/deals/{api.deal(stage='Won')['id']}"
    assert api.patch(path, close_date="2026-11-30")["close_date"] == "2026-11-30"
    assert "future" in api.refused("PATCH", path, close_date="2026-12-24")["close_date"]
    assert api.refused("PATCH", path, close_date=None)["close_date"] == "Enter the close date"
    body = {"name": "D", "organization_id": 1, "value": 1, "stage": "Lost"}
    assert "future" in api.refused("POST", "/deals", **body, close_date="2027-01-01")["close_date"]


def test_an_open_deals_close_date_is_optional(api):
    deal = api.deal(close_date="2027-01-15")
    assert api.patch(f"/deals/{deal['id']}", close_date=None)["close_date"] is None


# "Today" is the computer's date, which differs from the UTC date late in the evening


@pytest.mark.parametrize(
    ("utc", "zone", "date"),
    [
        ("2027-01-01T04:30:00", "America/New_York", "2026-12-31"),
        ("2026-12-31T23:30:00", "Pacific/Auckland", "2027-01-01"),
        ("2026-11-30T23:59:00", "UTC", "2026-11-30"),
    ],
)
def test_closing_uses_the_local_date(api, set_time, utc, zone, date):
    set_time(utc, zone)
    assert api.deal(stage="Won")["close_date"] == date


# Timeline entries


def changes(api, deal_id):
    entries = api.get(f"/deals/{deal_id}/timeline")
    return [e["description"] for e in entries if e["kind"] == "stage_change"]


def test_a_stage_change_adds_a_timeline_entry(api):
    deal = api.deal(stage="Proposal")
    assert changes(api, deal["id"]) == []
    api.post(f"/deals/{deal['id']}/move", stage="Negotiation", before_id=None)
    api.patch(f"/deals/{deal['id']}", stage="Won")
    assert changes(api, deal["id"]) == [
        "Moved from Negotiation to Won",
        "Moved from Proposal to Negotiation",
    ]


def test_no_entry_for_adding_editing_or_moving_within_a_column(api):
    org = api.organization()["id"]
    first = api.deal("First", org)
    second = api.deal("Second", org)
    api.post(f"/deals/{first['id']}/move", stage="New", before_id=second["id"])
    api.patch(f"/deals/{first['id']}", stage="New", value=5)
    assert changes(api, first["id"]) == []
