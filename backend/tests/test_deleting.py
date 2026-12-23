import pytest


@pytest.fixture
def linked(api):
    """An organization with a contact and a deal, each with an activity and a stage change."""
    org = api.organization()["id"]
    contact = api.contact(organization_id=org)["id"]
    deal = api.deal("Deal", org, contact_id=contact)["id"]
    api.patch(f"/deals/{deal}", stage="Qualified")
    api.activity("On contact", contact_id=contact, follow_up_date="2027-01-01")
    api.activity("On deal", deal_id=deal, follow_up_date="2027-01-01")
    return {"organization": org, "contact": contact, "deal": deal}


def descriptions(api, path):
    return [entry["description"] for entry in api.get(path)]


def test_deleting_an_organization_keeps_contacts_and_deals(api, linked):
    counts = api.get(f"/organizations/{linked['organization']}")
    assert (counts["contact_count"], counts["deal_count"]) == (1, 1)
    api.delete(f"/organizations/{linked['organization']}")
    assert api.get("/organizations") == []
    assert api.get(f"/contacts/{linked['contact']}")["organization_id"] is None
    assert api.get(f"/deals/{linked['deal']}")["organization_id"] is None


def test_deleting_a_contact_keeps_deals_and_drops_their_activities(api, linked):
    counts = api.get(f"/contacts/{linked['contact']}")
    assert (counts["deal_count"], counts["activity_count"], counts["open_follow_up_count"]) == (
        1,
        1,
        1,
    )
    api.delete(f"/contacts/{linked['contact']}")
    assert api.get(f"/deals/{linked['deal']}")["contact_id"] is None
    assert descriptions(api, f"/deals/{linked['deal']}/timeline") == [
        "On deal",
        "Moved from New to Qualified",
    ]


def test_deleting_a_deal_drops_its_activities_and_history(api, linked):
    counts = api.get(f"/deals/{linked['deal']}")
    assert (counts["activity_count"], counts["stage_change_count"]) == (1, 1)
    api.delete(f"/deals/{linked['deal']}")
    assert api.get("/deals") == []
    assert descriptions(api, f"/contacts/{linked['contact']}/timeline") == ["On contact"]
    assert api.client.patch("/api/activities/2", json={}).status_code == 404


def test_deleting_an_activity_deletes_only_that(api, linked):
    api.delete("/activities/1")
    assert descriptions(api, f"/contacts/{linked['contact']}/timeline") == [
        "On deal",
        "Moved from New to Qualified",
    ]
    assert len(api.get("/contacts")) == len(api.get("/deals")) == 1
