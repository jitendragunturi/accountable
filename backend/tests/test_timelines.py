def test_newest_first_and_a_contact_includes_their_deals(api, set_time):
    set_time("2026-12-01T09:00:00")
    contact = api.contact("Ada")["id"]
    other = api.contact("Bo")["id"]
    deal = api.deal("Vans", contact_id=contact)["id"]
    api.activity("Later", contact_id=contact, happened_at="2026-11-20T10:00:00Z")
    api.activity("Earlier", deal_id=deal, happened_at="2026-11-10T10:00:00Z")
    api.patch(f"/deals/{deal}", stage="Proposal")
    api.activity("Not theirs", contact_id=other)

    entries = api.get(f"/contacts/{contact}/timeline")
    assert [e["description"] for e in entries] == [
        "Moved from New to Proposal",
        "Later",
        "Earlier",
    ]
    assert [e["deal_name"] for e in entries] == ["Vans", None, "Vans"]
    assert [e["description"] for e in api.get(f"/deals/{deal}/timeline")] == [
        "Moved from New to Proposal",
        "Earlier",
    ]


def test_deal_entries_follow_the_current_main_contact(api):
    first, second = api.contact("First")["id"], api.contact("Second")["id"]
    deal = api.deal(contact_id=first)["id"]
    api.activity("On the deal", deal_id=deal)
    api.patch(f"/deals/{deal}", contact_id=second)
    assert api.get(f"/contacts/{first}/timeline") == []
    assert len(api.get(f"/contacts/{second}/timeline")) == 1
