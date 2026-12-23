from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, delete, insert, select, update

from backend import clock
from backend.errors import RuleError
from backend.routes.common import Writing, check_link, fetch, to_json
from backend.schemas import ActivityChanges, ActivityNew
from backend.tables import activities, contacts, deals, stage_changes

router = APIRouter(prefix="/api/activities")


def timeline_entries(
    conn: Connection, activity_where: Any, change_where: Any, limit: int | None = None
) -> list[dict[str, Any]]:
    """Activities and stage changes together, newest first.

    Each entry names the deal it belongs to, or else the contact.
    """
    logged = (
        select(
            activities,
            activities.c.happened_at.label("at"),
            deals.c.name.label("deal_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .where(activity_where)
        .order_by(activities.c.happened_at.desc(), activities.c.id.desc())
        .limit(limit)
    )
    moves = (
        select(
            stage_changes,
            stage_changes.c.changed_at.label("at"),
            deals.c.name.label("deal_name"),
        )
        .join(deals, deals.c.id == stage_changes.c.deal_id)
        .where(change_where)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(limit)
    )
    entries = [{**row, "kind": "activity"} for row in conn.execute(logged).mappings()]
    entries += [
        {
            "kind": "stage_change",
            "id": row["id"],
            "at": row["at"],
            "deal_id": row["deal_id"],
            "deal_name": row["deal_name"],
            "description": f"Moved from {row['from_stage']} to {row['to_stage']}",
        }
        for row in conn.execute(moves).mappings()
    ]
    entries.sort(key=lambda entry: (entry["at"], entry["id"]), reverse=True)
    return [to_json(entry) for entry in entries[:limit]]


def one_activity(conn: Connection, activity_id: int) -> dict[str, Any]:
    return to_json(fetch(conn, activities, activity_id, "activity"))


@router.post("", status_code=201)
def add_activity(new: ActivityNew, conn: Connection = Writing):
    if (new.contact_id is None) == (new.deal_id is None):
        raise RuleError("contact_id", "Link the activity to one contact or one deal")
    check_link(conn, contacts, new.contact_id, "contact_id", "contact")
    check_link(conn, deals, new.deal_id, "deal_id", "deal")
    values = new.model_dump()
    values["happened_at"] = new.happened_at or clock.now_utc()
    values["done"] = new.done and new.follow_up_date is not None
    activity_id = conn.execute(insert(activities).values(**values)).inserted_primary_key[0]
    return one_activity(conn, activity_id)


@router.patch("/{activity_id}")
def edit_activity(activity_id: int, changes: ActivityChanges, conn: Connection = Writing):
    before = fetch(conn, activities, activity_id, "activity")
    values = changes.model_dump(exclude_unset=True)
    # Done only means something with a follow-up date
    if values.get("follow_up_date", before["follow_up_date"]) is None:
        values["done"] = False
    values["updated_at"] = clock.now_utc()
    conn.execute(update(activities).where(activities.c.id == activity_id).values(**values))
    return one_activity(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = Writing):
    fetch(conn, activities, activity_id, "activity")
    conn.execute(delete(activities).where(activities.c.id == activity_id))
