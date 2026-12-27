import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from backend import seed
from backend.main import create_app
from backend.tables import app_state

LISTS = ("organizations", "contacts", "deals")


@pytest.fixture
def database(tmp_path, monkeypatch):
    path = tmp_path / "seed.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    return path


def start(database) -> TestClient:
    """What a start of the app does with the database."""
    return TestClient(create_app(database), base_url="http://127.0.0.1")


def counts(client) -> list[int]:
    return [len(client.get(f"/api/{name}").json()) for name in LISTS]


def no_question(_prompt):
    raise AssertionError("should not have asked")


def test_sample_data_is_added_once(database):
    client = start(database)
    assert counts(client) == [25, 60, 70]
    client.post("/api/organizations", json={"name": "Mine"})
    again = start(database)
    assert counts(again) == [26, 60, 70]
    with again.app.state.engine.connect() as conn:
        assert len(conn.execute(select(app_state)).all()) == 1


def test_deleted_records_stay_deleted(database):
    client = start(database)
    for name in LISTS:
        for record in client.get(f"/api/{name}").json():
            client.delete(f"/api/{name}/{record['id']}")
    assert counts(start(database)) == [0, 0, 0]


def test_yes_resets_without_asking(database, monkeypatch, capsys):
    client = start(database)
    client.post("/api/organizations", json={"name": "Mine"})
    monkeypatch.setattr("builtins.input", no_question)
    seed.main(["--yes"])
    assert counts(client) == [25, 60, 70]
    assert "Mine" not in [o["name"] for o in client.get("/api/organizations").json()]
    assert "180 activities" in capsys.readouterr().out


def test_empty_leaves_no_records_and_stays_empty(database):
    start(database)
    seed.main(["--empty", "--yes"])
    assert counts(start(database)) == [0, 0, 0]


def test_seed_before_the_first_start(database):
    seed.main(["--empty", "--yes"])
    assert counts(start(database)) == [0, 0, 0]


def test_it_says_how_many_records_and_no_changes_nothing(database, monkeypatch, capsys):
    client = start(database)
    client.post("/api/organizations", json={"name": "Mine"})
    for answer in ["no", "", "y"]:
        monkeypatch.setattr("builtins.input", lambda _prompt, answer=answer: answer)
        seed.main([])
        assert counts(client) == [26, 60, 70]
    output = capsys.readouterr().out
    assert "This will delete 26 organizations, 60 contacts, 70 deals and 180 activities." in output
    assert "Nothing was changed." in output


def test_saying_yes_resets(database, monkeypatch):
    client = start(database)
    client.post("/api/organizations", json={"name": "Mine"})
    monkeypatch.setattr("builtins.input", lambda _prompt: "yes")
    seed.main([])
    assert counts(client) == [25, 60, 70]
