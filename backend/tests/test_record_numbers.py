"""Numbers that no record can have, including ones too large for the database."""

import pytest

TOO_LARGE = [2**63, 99999999999999999999]


@pytest.mark.parametrize("number", [0, -99999999999999999999, *TOO_LARGE])
@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("GET", "/organizations/{}", None),
        ("PATCH", "/organizations/{}", {}),
        ("DELETE", "/organizations/{}", None),
        ("GET", "/contacts/{}", None),
        ("GET", "/contacts/{}/timeline", None),
        ("PATCH", "/contacts/{}", {}),
        ("DELETE", "/contacts/{}", None),
        ("GET", "/deals/{}", None),
        ("GET", "/deals/{}/timeline", None),
        ("PATCH", "/deals/{}", {}),
        ("POST", "/deals/{}/move", {"stage": "Won", "before_id": None}),
        ("DELETE", "/deals/{}", None),
        ("PATCH", "/activities/{}", {}),
        ("DELETE", "/activities/{}", None),
    ],
)
def test_an_impossible_record_number_is_not_found(client, method, path, body, number):
    response = client.request(method, f"/api{path.format(number)}", json=body)
    assert response.status_code == 404, response.text


@pytest.mark.parametrize("number", TOO_LARGE)
@pytest.mark.parametrize(
    ("path", "body", "field", "message"),
    [
        ("/contacts", {"name": "A"}, "organization_id", "Choose an organization"),
        ("/deals", {"name": "D", "value": 1}, "organization_id", "Choose an organization"),
        (
            "/deals",
            {"name": "D", "value": 1, "organization_id": 1},
            "contact_id",
            "Choose a contact",
        ),
        ("/activities", {"type": "Note", "description": "x"}, "contact_id", "Choose a contact"),
        ("/activities", {"type": "Note", "description": "x"}, "deal_id", "Choose a deal"),
    ],
)
def test_a_new_record_cannot_link_to_an_impossible_number(api, path, body, field, message, number):
    api.organization()
    assert api.refused("POST", path, **body, **{field: number}) == {field: message}


@pytest.mark.parametrize("number", TOO_LARGE)
def test_an_edit_or_move_cannot_name_an_impossible_number(api, number):
    deal = f"/deals/{api.deal()['id']}"
    contact = f"/contacts/{api.contact()['id']}"

    assert api.refused("PATCH", contact, organization_id=number) == {
        "organization_id": "Choose an organization"
    }
    assert api.refused("PATCH", deal, organization_id=number) == {
        "organization_id": "Choose an organization"
    }
    assert api.refused("PATCH", deal, contact_id=number) == {"contact_id": "Choose a contact"}
    assert api.refused("POST", f"{deal}/move", stage="New", before_id=number) == {
        "before_id": "That card has moved. Try again"
    }


def test_the_largest_possible_number_is_only_a_missing_record(api):
    largest = 2**63 - 1
    assert api.client.get(f"/api/deals/{largest}").status_code == 404
    assert api.refused("POST", "/contacts", name="A", organization_id=largest) == {
        "organization_id": "That organization no longer exists. Choose another"
    }
