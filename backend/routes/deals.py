from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, bindparam, case, delete, func, insert, select, update

from backend import clock
from backend.errors import RuleError
from backend.routes.activities import timeline_entries
from backend.routes.common import Reading, Writing, check_link, fetch, to_json
from backend.schemas import DealChanges, DealMove, DealNew
from backend.stages import stage_fields
from backend.tables import activities, contacts, deals, organizations, stage_changes

router = APIRouter(prefix="/api/deals")

OPEN_FOLLOW_UP = case(
    (activities.c.follow_up_date.is_not(None) & activities.c.done.is_(False), 1), else_=0
)


def deal_rows(conn: Connection, *where: Any) -> list[dict[str, Any]]:
    """Deals with the names and counts that the screens need."""
    logged = (
        select(
            activities.c.deal_id,
            func.count().label("activity_count"),
            func.sum(OPEN_FOLLOW_UP).label("open_follow_up_count"),
        )
        .group_by(activities.c.deal_id)
        .subquery()
    )
    moves = (
        select(stage_changes.c.deal_id, func.count().label("stage_change_count"))
        .group_by(stage_changes.c.deal_id)
        .subquery()
    )
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
            func.coalesce(logged.c.activity_count, 0).label("activity_count"),
            func.coalesce(logged.c.open_follow_up_count, 0).label("open_follow_up_count"),
            func.coalesce(moves.c.stage_change_count, 0).label("stage_change_count"),
        )
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
        .outerjoin(logged, logged.c.deal_id == deals.c.id)
        .outerjoin(moves, moves.c.deal_id == deals.c.id)
        .where(*where)
        .order_by(deals.c.position, deals.c.id)
    )
    result = []
    for row in conn.execute(query).mappings():
        deal = dict(row)
        closed_on = deal.pop("closed_on")
        deal.pop("furthest_stage")
        # Screens show one close date. The expected one is kept for reopening.
        deal["close_date"] = closed_on or deal["expected_close_date"]
        result.append(to_json(deal))
    return result


def column_ids(conn: Connection, stage: str, without: int | None = None) -> list[int]:
    """The cards in a column, top first."""
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [deal_id for deal_id in conn.scalars(query) if deal_id != without]


def renumber(conn: Connection, ids: list[int]) -> None:
    if not ids:
        return
    statement = (
        update(deals).where(deals.c.id == bindparam("deal")).values(position=bindparam("place"))
    )
    conn.execute(statement, [{"deal": deal_id, "place": place} for place, deal_id in enumerate(ids)])


def record_stage_change(conn: Connection, before: dict[str, Any], after: dict[str, Any]) -> None:
    conn.execute(
        insert(stage_changes).values(
            deal_id=before["id"],
            from_stage=before["stage"],
            to_stage=after["stage"],
            changed_at=clock.now_utc(),
        )
    )


def make_customer(conn: Connection, contact_id: int | None) -> None:
    if contact_id is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id, contacts.c.status != "Customer")
            .values(status="Customer", updated_at=clock.now_utc())
        )


def one_deal(conn: Connection, deal_id: int) -> dict[str, Any]:
    fetch(conn, deals, deal_id, "deal")
    return deal_rows(conn, deals.c.id == deal_id)[0]


@router.get("")
def list_deals(conn: Connection = Reading):
    return deal_rows(conn)


@router.get("/{deal_id}")
def read_deal(deal_id: int, conn: Connection = Reading):
    return one_deal(conn, deal_id)


@router.get("/{deal_id}/timeline")
def deal_timeline(deal_id: int, conn: Connection = Reading):
    fetch(conn, deals, deal_id, "deal")
    return timeline_entries(
        conn, activities.c.deal_id == deal_id, stage_changes.c.deal_id == deal_id
    )


@router.post("", status_code=201)
def add_deal(new: DealNew, conn: Connection = Writing):
    check_link(conn, organizations, new.organization_id, "organization_id", "organization")
    check_link(conn, contacts, new.contact_id, "contact_id", "contact")
    sent = new.model_dump(exclude_unset=True)
    values = stage_fields(None, new.stage, sent, clock.today())
    deal_id = conn.execute(
        insert(deals).values(
            name=new.name,
            organization_id=new.organization_id,
            contact_id=new.contact_id,
            value=new.value,
            position=0,
            **values,
        )
    ).inserted_primary_key[0]
    # A new deal goes to the top of its column
    renumber(conn, [deal_id, *column_ids(conn, new.stage, without=deal_id)])
    if new.stage == "Won":
        make_customer(conn, new.contact_id)
    return one_deal(conn, deal_id)


@router.patch("/{deal_id}")
def edit_deal(deal_id: int, changes: DealChanges, conn: Connection = Writing):
    before = fetch(conn, deals, deal_id, "deal")
    sent = changes.model_dump(exclude_unset=True)
    if "organization_id" in sent and sent["organization_id"] is None:
        if before["organization_id"] is not None:
            raise RuleError("organization_id", "Choose an organization")
    check_link(conn, organizations, sent.get("organization_id"), "organization_id", "organization")
    check_link(conn, contacts, sent.get("contact_id"), "contact_id", "contact")

    values = stage_fields(before, sent.get("stage", before["stage"]), sent, clock.today())
    for field in ("name", "organization_id", "contact_id", "value"):
        if field in sent:
            values[field] = sent[field]
    values["updated_at"] = clock.now_utc()
    moved = values["stage"] != before["stage"]
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))

    if moved:
        renumber(conn, [deal_id, *column_ids(conn, values["stage"], without=deal_id)])
        renumber(conn, column_ids(conn, before["stage"]))
        record_stage_change(conn, before, values)
        if values["stage"] == "Won":
            make_customer(conn, values.get("contact_id", before["contact_id"]))
    return one_deal(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, move: DealMove, conn: Connection = Writing):
    before = fetch(conn, deals, deal_id, "deal")
    moved = move.stage != before["stage"]
    if move.before_id == deal_id:
        if moved:
            raise RuleError("before_id", "That card has moved. Try again")
        return one_deal(conn, deal_id)

    column = column_ids(conn, move.stage, without=deal_id)
    if move.before_id is None:
        column.append(deal_id)
    elif move.before_id in column:
        column.insert(column.index(move.before_id), deal_id)
    else:
        raise RuleError("before_id", "That card has moved. Try again")

    if moved:
        values = stage_fields(before, move.stage, {}, clock.today())
        values["updated_at"] = clock.now_utc()
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
        record_stage_change(conn, before, values)
        if move.stage == "Won":
            make_customer(conn, before["contact_id"])
    renumber(conn, column)
    if moved:
        renumber(conn, column_ids(conn, before["stage"]))
    return one_deal(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = Writing):
    before = fetch(conn, deals, deal_id, "deal")
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    renumber(conn, column_ids(conn, before["stage"]))
