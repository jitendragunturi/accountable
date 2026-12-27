import os
import tempfile
import time
from datetime import datetime
from pathlib import Path

import pytest

# Before anything opens a database: tests only ever use their own
os.environ["ACCOUNTABLE_TESTING"] = "1"
os.environ["ACCOUNTABLE_DB"] = str(Path(tempfile.mkdtemp(prefix="accountable-")) / "test.db")

from fastapi.testclient import TestClient

from backend import clock
from backend.main import create_app


class Api:
    """Short ways to add records in tests, each failing loudly if the API refuses."""

    def __init__(self, client: TestClient):
        self.client = client

    def get(self, path: str):
        response = self.client.get(f"/api{path}")
        assert response.status_code == 200, response.text
        return response.json()

    def post(self, path: str, **body):
        response = self.client.post(f"/api{path}", json=body)
        assert response.status_code in (200, 201), response.text
        return response.json()

    def patch(self, path: str, **body):
        response = self.client.patch(f"/api{path}", json=body)
        assert response.status_code == 200, response.text
        return response.json()

    def delete(self, path: str) -> None:
        response = self.client.delete(f"/api{path}")
        assert response.status_code == 204, response.text

    def refused(self, method: str, path: str, **body) -> dict[str, str]:
        """The messages, by field, for a request that should be turned down."""
        response = self.client.request(method, f"/api{path}", json=body)
        assert response.status_code == 422, response.text
        return {item["field"]: item["message"] for item in response.json()["errors"]}

    def organization(self, name: str = "Acme", **fields):
        return self.post("/organizations", name=name, **fields)

    def contact(self, name: str = "Ada Lane", **fields):
        return self.post("/contacts", name=name, **fields)

    def deal(self, name: str = "Deal", organization_id: int | None = None, **fields):
        organization_id = organization_id or self.organization()["id"]
        fields.setdefault("value", 1000)
        return self.post("/deals", name=name, organization_id=organization_id, **fields)

    def activity(self, description: str = "Spoke", **fields):
        fields.setdefault("type", "Note")
        return self.post("/activities", description=description, **fields)


@pytest.fixture
def client(tmp_path):
    app = create_app(tmp_path / "test.db", sample_data=False)
    yield TestClient(app, base_url="http://127.0.0.1")
    app.state.engine.dispose()


@pytest.fixture
def api(client):
    return Api(client)


@pytest.fixture
def set_time(monkeypatch):
    """Fixes the clock. Takes a UTC time, and optionally the computer's time zone."""

    def fix(utc: str, zone: str = "UTC"):
        if hasattr(time, "tzset"):
            monkeypatch.setenv("TZ", zone)
            time.tzset()
        elif zone != "UTC":
            pytest.skip("Changing the time zone needs Mac or Linux")
        monkeypatch.setattr(clock, "now_utc", lambda: datetime.fromisoformat(utc))

    yield fix
    monkeypatch.undo()
    if hasattr(time, "tzset"):
        time.tzset()
