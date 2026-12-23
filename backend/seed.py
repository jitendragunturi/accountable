"""`npm run seed`: resets the database to the sample data, or empties it."""

import argparse

from sqlalchemy import Connection, delete, func, insert, select

from backend import db
from backend.sample_data import add_sample_data
from backend.tables import activities, app_state, contacts, deals, organizations, stage_changes

COUNTED = {
    "organization": organizations,
    "contact": contacts,
    "deal": deals,
    "activity": activities,
}


def describe_records(conn: Connection) -> str:
    parts = []
    for name, table in COUNTED.items():
        count = conn.scalar(select(func.count()).select_from(table))
        plural = "activities" if name == "activity" else f"{name}s"
        parts.append(f"{count} {name if count == 1 else plural}")
    return f"{', '.join(parts[:-1])} and {parts[-1]}"


def reset(conn: Connection, empty: bool) -> None:
    for table in (activities, stage_changes, deals, contacts, organizations):
        conn.execute(delete(table))
    if not empty:
        add_sample_data(conn)
    # Stops an emptied database from being filled again on the next start
    if conn.execute(select(app_state.c.id)).first() is None:
        conn.execute(insert(app_state).values(sample_data_added=True))


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="npm run seed --", description=__doc__)
    parser.add_argument("--empty", action="store_true", help="leave no records")
    parser.add_argument("--yes", action="store_true", help="don't ask first")
    options = parser.parse_args(argv)

    engine = db.create_db_engine(db.database_path())
    try:
        if not options.yes:
            with engine.connect() as conn:
                print(f"This will delete {describe_records(conn)}.")
            after = "nothing in their place" if options.empty else "the sample data in their place"
            try:
                answer = input(f'Type "yes" to delete them and leave {after}: ')
            except (EOFError, KeyboardInterrupt):
                answer = ""
                print()
            if answer.strip().lower() != "yes":
                print("Nothing was changed.")
                return
        with db.write(engine) as conn:
            reset(conn, options.empty)
        with engine.connect() as conn:
            print(f"Done. There are now {describe_records(conn)}. Refresh the page to see them.")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
