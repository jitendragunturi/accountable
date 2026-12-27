import os
import sqlite3
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import URL, Connection, Engine, create_engine, event, update

from backend.tables import app_state, metadata

REAL_DATABASE = Path(__file__).resolve().parent.parent / "data" / "accountable.db"


def database_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or REAL_DATABASE)


def create_db_engine(path: Path) -> Engine:
    """Opens the database, creating the file and any missing tables."""
    if os.environ.get("ACCOUNTABLE_TESTING") and path.resolve() == REAL_DATABASE.resolve():
        raise RuntimeError("Tests must not use the real database")
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(URL.create("sqlite", database=str(path)))

    @event.listens_for(engine, "connect")
    def switch_on_foreign_keys(dbapi_connection, _record):
        dbapi_connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)

    metadata.create_all(engine)
    return engine


@contextmanager
def write(engine: Engine) -> Generator[Connection]:
    """One transaction for a change and everything that follows from it."""
    with engine.begin() as conn:
        # Writing first takes SQLite's write lock, so what is read next can't change underneath us
        conn.execute(update(app_state).values(sample_data_added=app_state.c.sample_data_added))
        yield conn
