from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, insert, or_, select, update

from backend import clock
from backend.routes.activities import timeline_entries
from backend.routes.common import Reading, Writing, check_link, fetch, to_json
from backend.routes.deals import OPEN_FOLLOW_UP, deal_rows
from backend.schemas import ContactChanges, ContactNew
from backend.tables import activities, contacts, deals, organizations, stage_changes

router = APIRouter(prefix="/api/contacts")


def contact_rows(conn: Connection, *where: Any) -> list[dict[str, Any]]:
    held = (
        select(deals.c.contact_id, func.count().label("deal_count"))
        .group_by(deals.c.contact_id)
        .subquery()
    )
    logged = (
        select(
            activities.c.contact_id,
            func.count().label("activity_count"),
            func.sum(OPEN_FOLLOW_UP).label("open_follow_up_count"),
        )
        .group_by(activities.c.contact_id)
        .subquery()
    )
    query = (
        select(
            contacts,
            organizations.c.name.label("organization_name"),
            func.coalesce(held.c.deal_count, 0).label("deal_count"),
            func.coalesce(logged.c.activity_count, 0).label("activity_count"),
            func.coalesce(logged.c.open_follow_up_count, 0).label("open_follow_up_count"),
        )
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .outerjoin(held, held.c.contact_id == contacts.c.id)
        .outerjoin(logged, logged.c.contact_id == contacts.c.id)
        .where(*where)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    return [to_json(row) for row in conn.execute(query).mappings()]


def one_contact(conn: Connection, contact_id: int) -> dict[str, Any]:
    fetch(conn, contacts, contact_id, "contact")
    return contact_rows(conn, contacts.c.id == contact_id)[0]


@router.get("")
def list_contacts(conn: Connection = Reading):
    return contact_rows(conn)


@router.get("/{contact_id}")
def read_contact(contact_id: int, conn: Connection = Reading):
    contact = one_contact(conn, contact_id)
    return {**contact, "deals": deal_rows(conn, deals.c.contact_id == contact_id)}


@router.get("/{contact_id}/timeline")
def contact_timeline(contact_id: int, conn: Connection = Reading):
    fetch(conn, contacts, contact_id, "contact")
    # Includes the deals this person is the main contact for now
    theirs = select(deals.c.id).where(deals.c.contact_id == contact_id)
    return timeline_entries(
        conn,
        or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(theirs)),
        stage_changes.c.deal_id.in_(theirs),
    )


@router.post("", status_code=201)
def add_contact(new: ContactNew, conn: Connection = Writing):
    check_link(conn, organizations, new.organization_id, "organization_id", "organization")
    contact_id = conn.execute(insert(contacts).values(**new.model_dump())).inserted_primary_key[0]
    return one_contact(conn, contact_id)


@router.patch("/{contact_id}")
def edit_contact(contact_id: int, changes: ContactChanges, conn: Connection = Writing):
    fetch(conn, contacts, contact_id, "contact")
    values = changes.model_dump(exclude_unset=True)
    check_link(conn, organizations, values.get("organization_id"), "organization_id", "organization")
    values["updated_at"] = clock.now_utc()
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**values))
    return one_contact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = Writing):
    fetch(conn, contacts, contact_id, "contact")
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
