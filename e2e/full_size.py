"""Fills the database named by ACCOUNTABLE_DB to the spec's full size, for the speed tests.

1,000 each of organizations, contacts and deals, and 5,000 activities.
"""

import random
from datetime import timedelta

from sqlalchemy import insert

from backend import clock, db
from backend.seed import reset
from backend.stages import OPEN_STAGES, STAGES, USUAL_PROBABILITY
from backend.tables import activities, contacts, deals, organizations

SIZE = 1000
ACTIVITIES = 5000


def fill() -> None:
    rng = random.Random(1)
    today = clock.today()
    now = clock.now_utc()
    ids = range(1, SIZE + 1)
    engine = db.create_db_engine(db.database_path())
    with db.write(engine) as conn:
        reset(conn, empty=True)
        conn.execute(
            insert(organizations),
            [
                {"id": i, "name": f"Organization {i:04}", "industry": f"Industry {i % 8}"}
                for i in ids
            ],
        )
        conn.execute(
            insert(contacts),
            [
                {
                    "id": i,
                    "name": f"Contact {i:04}",
                    "email": f"contact{i}@example.com",
                    "status": ["Lead", "Qualified", "Customer"][i % 3],
                    "organization_id": i,
                }
                for i in ids
            ],
        )
        rows = []
        places = dict.fromkeys(STAGES, 0)
        for i in ids:
            stage = STAGES[i % len(STAGES)]
            closed = None if stage in OPEN_STAGES else today - timedelta(days=rng.randint(0, 360))
            rows.append(
                {
                    "id": i,
                    "name": f"Deal {i:04}",
                    "organization_id": i,
                    "contact_id": i,
                    "stage": stage,
                    "furthest_stage": stage if stage in OPEN_STAGES else rng.choice(OPEN_STAGES),
                    "value": rng.randrange(1000, 90000, 500),
                    "probability": USUAL_PROBABILITY[stage],
                    "expected_close_date": today + timedelta(days=rng.randint(-20, 90)),
                    "closed_on": closed,
                    "position": places[stage],
                }
            )
            places[stage] += 1
        conn.execute(insert(deals), rows)
        conn.execute(
            insert(activities),
            [
                {
                    "type": ["Note", "Call", "Email"][i % 3],
                    "deal_id": rng.randint(1, SIZE),
                    "description": f"Activity {i}",
                    "happened_at": now - timedelta(minutes=i * 60),
                    # A few hundred open follow-ups, a heavy load for the dashboard
                    "follow_up_date": today + timedelta(days=i % 30 - 10) if i % 20 == 0 else None,
                    "done": False,
                }
                for i in range(ACTIVITIES)
            ],
        )
    engine.dispose()


if __name__ == "__main__":
    fill()
