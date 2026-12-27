from collections.abc import Iterator
from datetime import date, datetime
from typing import Any

from fastapi import Depends, Request
from sqlalchemy import Connection, Table, insert, select

from backend import db
from backend.errors import NotFound, RuleError
from backend.tables import LARGEST_ID


def read_conn(request: Request) -> Iterator[Connection]:
    with request.app.state.engine.connect() as conn:
        yield conn


def write_conn(request: Request) -> Iterator[Connection]:
    with db.write(request.app.state.engine) as conn:
        yield conn


# scope="function" commits before the response is sent, so a reload sees the change
Reading = Depends(read_conn, scope="function")
Writing = Depends(write_conn, scope="function")


def fetch(conn: Connection, table: Table, record_id: int, what: str) -> dict[str, Any]:
    row = None
    if 1 <= record_id <= LARGEST_ID:
        row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise NotFound(what)
    return dict(row)


def insert_record(conn: Connection, table: Table, values: dict[str, Any]) -> int:
    """Adds a row and gives back its id."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()


def check_link(
    conn: Connection, table: Table, record_id: int | None, field: str, what: str
) -> None:
    """A link sent by the browser must point at a record that exists."""
    if record_id is None:
        return
    if conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is None:
        raise RuleError(field, f"That {what} no longer exists. Choose another")


def to_json(row: Any) -> dict[str, Any]:
    """Times are stored in UTC, so they are marked with a Z on the way out."""
    result = {}
    for key, value in dict(row).items():
        if isinstance(value, datetime):
            value = value.isoformat(timespec="seconds") + "Z"
        elif isinstance(value, date):
            value = value.isoformat()
        result[key] = value
    return result
