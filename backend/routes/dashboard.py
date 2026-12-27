"""Every figure on the dashboard. The board works out its own totals."""

from collections.abc import Sequence
from datetime import date
from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, func, select, true

from backend import clock
from backend.routes.activities import timeline_entries
from backend.routes.common import Reading, to_json
from backend.stages import OPEN_STAGES
from backend.tables import activities, contacts, deals

router = APIRouter(prefix="/api/dashboard")

RECENT = 10


def _totals(rows: Sequence[Any]) -> dict[str, int]:
    weighted = sum(row.value * row.probability for row in rows)
    return {
        "count": len(rows),
        "value": sum(row.value for row in rows),
        # Rounded once, after adding up; halves go up, as they do on the board
        "expected": (weighted + 50) // 100,
    }


def _last_12_months(today: date) -> list[str]:
    """As `2026-01`, oldest first, ending with this month."""
    this = today.year * 12 + today.month - 1
    return [f"{index // 12}-{index % 12 + 1:02}" for index in range(this - 11, this + 1)]


def _won_by_month(won: Sequence[Any], today: date) -> list[dict[str, Any]]:
    months: dict[str, dict[str, Any]] = {
        month: {"month": month, "revenue": 0, "count": 0} for month in _last_12_months(today)
    }
    for row in won:
        month = months.get(f"{row.closed_on.year}-{row.closed_on.month:02}")
        if month:
            month["revenue"] += row.value
            month["count"] += 1
    return list(months.values())


def _funnel(rows: Sequence[Any]) -> list[dict[str, Any]]:
    """A won deal counts at every stage; the rest up to the furthest open stage they reached."""
    won = [row for row in rows if row.stage == "Won"]
    levels = []
    for level, stage in enumerate(OPEN_STAGES):
        reached = [
            row
            for row in rows
            if row.stage == "Won" or OPEN_STAGES.index(row.furthest_stage) >= level
        ]
        levels.append((stage, reached))
    levels.append(("Won", won))
    return [
        {"stage": stage, "count": len(reached), "value": sum(row.value for row in reached)}
        for stage, reached in levels
    ]


def _follow_ups(conn: Connection) -> list[dict[str, Any]]:
    # A deal's follow-up is with its main contact
    contact_id = func.coalesce(activities.c.contact_id, deals.c.contact_id)
    query = (
        select(
            activities.c.id,
            activities.c.description,
            activities.c.follow_up_date,
            activities.c.deal_id,
            deals.c.name.label("deal_name"),
            contacts.c.id.label("contact_id"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(contacts, contacts.c.id == contact_id)
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        # Earliest first also puts overdue before today before upcoming
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    return [to_json(row) for row in conn.execute(query).mappings()]


@router.get("")
def read_dashboard(conn: Connection = Reading):
    today = clock.today()
    rows = conn.execute(
        select(
            deals.c.stage,
            deals.c.furthest_stage,
            deals.c.value,
            deals.c.probability,
            deals.c.closed_on,
        )
    ).all()
    months = _won_by_month([row for row in rows if row.stage == "Won"], today)
    return {
        "this_month": months[-1],
        "last_month": months[-2],
        "open": _totals([row for row in rows if row.stage in OPEN_STAGES]),
        "months": months,
        "pipeline": [
            {"stage": stage, **_totals([row for row in rows if row.stage == stage])}
            for stage in OPEN_STAGES
        ],
        "funnel": _funnel(rows),
        "follow_ups": _follow_ups(conn),
        "recent": timeline_entries(conn, true(), true(), limit=RECENT),
    }
