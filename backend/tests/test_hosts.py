import pytest


@pytest.mark.parametrize("host", ["127.0.0.1", "127.0.0.1:8000", "localhost", "localhost:5173"])
def test_requests_for_this_computer_are_answered(api, host):
    assert api.client.get("/api/health", headers={"Host": host}).status_code == 200


@pytest.mark.parametrize(
    "host",
    ["evil.example", "evil.example:8000", "127.0.0.1.evil.example", "localhost.evil.example", ""],
)
def test_requests_for_any_other_host_are_refused(api, host):
    contact = api.contact()
    headers = {"Host": host}

    read = api.client.get("/api/contacts", headers=headers)
    assert read.status_code == 400
    assert contact["name"] not in read.text

    deleted = api.client.delete(f"/api/contacts/{contact['id']}", headers=headers)
    assert deleted.status_code == 400
    assert len(api.get("/contacts")) == 1
