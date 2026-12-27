import pytest
from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError

from backend import db
from backend.db import REAL_DATABASE, create_db_engine
from backend.tables import activities, organizations


def test_tests_cannot_open_the_real_database():
    with pytest.raises(RuntimeError):
        create_db_engine(REAL_DATABASE)


def test_text_is_trimmed_and_blank_optional_text_is_nothing(api):
    saved = api.organization("  Acme  ", industry="  ", notes=" Big ")
    assert (saved["name"], saved["industry"], saved["notes"]) == ("Acme", None, "Big")
    assert saved["created_at"].endswith("Z")


@pytest.mark.parametrize(
    ("path", "body", "field", "message"),
    [
        ("/organizations", {"name": "  "}, "name", "Enter a name"),
        ("/organizations", {}, "name", "Enter a name"),
        ("/contacts", {"name": ""}, "name", "Enter a name"),
        ("/deals", {"name": "D", "value": 1}, "organization_id", "Choose an organization"),
        ("/activities", {"type": "Note", "description": " "}, "description", "Enter a description"),
        ("/activities", {"description": "x"}, "type", "Choose Note, Call or Email"),
    ],
)
def test_required_fields(api, path, body, field, message):
    assert api.refused("POST", path, **body)[field] == message


@pytest.mark.parametrize("path", ["/organizations", "/contacts", "/deals"])
def test_a_required_name_cannot_be_cleared(api, path):
    api.deal("D", contact_id=api.contact()["id"])
    assert api.refused("PATCH", f"{path}/1", name="")["name"] == "Enter a name"
    assert api.refused("PATCH", f"{path}/1", name=None)["name"] == "Enter a name"


def test_email_must_look_like_one(api):
    for email in ["ada", "ada@", "@example.com", "ada @example.com", "ada@example"]:
        assert "email address" in api.refused("POST", "/contacts", name="Ada", email=email)["email"]
    assert api.contact(email=" ada@example.com ")["email"] == "ada@example.com"
    assert api.contact(email="")["email"] is None


def test_website_gets_https_if_left_out(api):
    assert api.organization(website="acme.example.com")["website"] == "https://acme.example.com"
    assert api.organization(website="http://a.example.com")["website"] == "http://a.example.com"
    assert api.organization(website="javascript://x")["website"].startswith("https://")


def test_value_is_whole_dollars_of_zero_or_more(api):
    org = api.organization()["id"]
    for value in [-1, 10.5, "ten", None, 10**15]:
        problems = api.refused("POST", "/deals", name="D", organization_id=org, value=value)
        assert problems["value"] == "Enter a whole number of dollars, 0 or more"
    assert api.deal(organization_id=org, value=0)["value"] == 0


def test_probability_is_0_to_100(api):
    org = api.organization()["id"]
    for probability in [-1, 101, 2.5]:
        body = {"name": "D", "organization_id": org, "value": 1, "probability": probability}
        assert "0 to 100" in api.refused("POST", "/deals", **body)["probability"]
    assert api.deal(organization_id=org, probability=0)["probability"] == 0


def test_activity_dates_cannot_be_in_the_future(api, set_time):
    set_time("2026-06-10T12:00:00")
    contact = api.contact()["id"]
    body = {"type": "Call", "description": "x", "contact_id": contact}
    problems = api.refused("POST", "/activities", **body, happened_at="2026-06-11T12:00:00Z")
    assert problems["happened_at"] == "Enter a time that isn't in the future"
    # 13:00 two hours east of UTC is 11:00 UTC, which has passed
    saved = api.activity(contact_id=contact, happened_at="2026-06-10T13:00:00+02:00")
    assert saved["happened_at"] == "2026-06-10T11:00:00Z"
    assert api.activity(contact_id=contact)["happened_at"] == "2026-06-10T12:00:00Z"


@pytest.mark.parametrize("moment", ["0001-01-01T00:00:00+01:00", "9999-12-31T23:59:59-01:00"])
def test_a_time_past_the_ends_of_the_calendar_is_refused(api, moment):
    body = {"type": "Call", "description": "x", "contact_id": api.contact()["id"]}
    problems = api.refused("POST", "/activities", **body, happened_at=moment)
    assert problems == {"happened_at": "Enter a date and time"}


def test_an_activity_has_exactly_one_link(api):
    deal = api.deal(contact_id=api.contact()["id"])
    for links in [{}, {"contact_id": 1, "deal_id": deal["id"]}]:
        api.refused("POST", "/activities", type="Note", description="x", **links)
    # The database refuses it too
    with pytest.raises(IntegrityError), db.write(api.client.app.state.engine) as conn:
        conn.execute(insert(activities).values(type="Note", description="x", happened_at=None))


def test_links_must_point_at_records_that_exist(api):
    assert (
        "no longer exists"
        in api.refused("POST", "/contacts", name="A", organization_id=9)["organization_id"]
    )
    assert api.client.get("/api/contacts/9").status_code == 404
    assert api.client.delete("/api/deals/9").status_code == 404


def test_done_needs_a_follow_up_date(api):
    contact = api.contact()["id"]
    assert api.activity(contact_id=contact, done=True)["done"] is False
    saved = api.activity(contact_id=contact, follow_up_date="2026-07-01", done=True)
    assert saved["done"] is True
    assert api.patch(f"/activities/{saved['id']}", follow_up_date=None)["done"] is False


def test_contacts_start_as_leads(api):
    assert api.contact()["status"] == "Lead"


def test_an_organization_cannot_be_removed_from_a_deal_by_hand(api):
    deal = api.deal()
    problems = api.refused("PATCH", f"/deals/{deal['id']}", organization_id=None)
    assert problems["organization_id"] == "Choose an organization"
    # Once the organization is deleted, the deal can still be edited
    api.delete(f"/organizations/{deal['organization_id']}")
    saved = api.patch(f"/deals/{deal['id']}", organization_id=None, name="Still here")
    assert saved["organization_id"] is None


def test_a_change_that_fails_leaves_nothing_behind(api):
    engine = api.client.app.state.engine
    with pytest.raises(InterruptedError), db.write(engine) as conn:
        conn.execute(insert(organizations).values(name="Half done"))
        raise InterruptedError
    with engine.connect() as conn:
        assert conn.execute(select(organizations)).first() is None


def test_lists_carry_names_and_counts(api):
    org = api.organization("Acme")["id"]
    contact = api.contact("Ada", organization_id=org)["id"]
    api.deal("Open", org, contact_id=contact, value=500)
    api.deal("Won", org, stage="Won", value=900)
    api.activity(contact_id=contact, follow_up_date="2026-07-01")

    [organization] = api.get("/organizations")
    assert (organization["contact_count"], organization["deal_count"]) == (1, 2)
    assert (organization["open_deal_count"], organization["open_value"]) == (1, 500)
    [person] = api.get("/contacts")
    assert (person["organization_name"], person["deal_count"]) == ("Acme", 1)
    assert (person["activity_count"], person["open_follow_up_count"]) == (1, 1)
    open_deal = next(d for d in api.get("/deals") if d["name"] == "Open")
    assert (open_deal["organization_name"], open_deal["contact_name"]) == ("Acme", "Ada")
    detail = api.get(f"/organizations/{org}")
    assert (len(detail["contacts"]), len(detail["deals"])) == (1, 2)
    assert len(api.get(f"/contacts/{contact}")["deals"]) == 1


@pytest.mark.parametrize(
    ("path", "field", "message"),
    [
        ("/contacts", "status", "Choose Lead, Qualified or Customer"),
        ("/deals", "stage", "Choose a stage"),
        ("/deals", "value", "Enter a whole number of dollars, 0 or more"),
        ("/deals", "probability", "Enter a whole number from 0 to 100"),
        ("/activities", "type", "Choose Note, Call or Email"),
        ("/activities", "description", "Enter a description"),
        ("/activities", "happened_at", "Enter a date and time"),
        ("/activities", "done", "Check this value"),
    ],
)
def test_an_edit_cannot_clear_a_required_field(api, path, field, message):
    contact = api.contact()["id"]
    api.deal("D", contact_id=contact)
    api.activity(contact_id=contact)
    assert api.refused("PATCH", f"{path}/1", **{field: None}) == {field: message}
