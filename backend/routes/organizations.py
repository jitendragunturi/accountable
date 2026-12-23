from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend import clock
from backend.routes.common import Reading, Writing, fetch, to_json
from backend.routes.contacts import contact_rows
from backend.routes.deals import deal_rows
from backend.schemas import OrganizationChanges, OrganizationNew
from backend.stages import OPEN_STAGES
from backend.tables import contacts, deals, organizations

router = APIRouter(prefix="/api/organizations")


def organization_rows(conn: Connection, *where: Any) -> list[dict[str, Any]]:
    people = (
        select(contacts.c.organization_id, func.count().label("contact_count"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    is_open = deals.c.stage.in_(OPEN_STAGES)
    sales = (
        select(
            deals.c.organization_id,
            func.count().label("deal_count"),
            func.sum(case((is_open, 1), else_=0)).label("open_deal_count"),
            func.sum(case((is_open, deals.c.value), else_=0)).label("open_value"),
        )
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            func.coalesce(people.c.contact_count, 0).label("contact_count"),
            func.coalesce(sales.c.deal_count, 0).label("deal_count"),
            func.coalesce(sales.c.open_deal_count, 0).label("open_deal_count"),
            func.coalesce(sales.c.open_value, 0).label("open_value"),
        )
        .outerjoin(people, people.c.organization_id == organizations.c.id)
        .outerjoin(sales, sales.c.organization_id == organizations.c.id)
        .where(*where)
        .order_by(func.lower(organizations.c.name), organizations.c.id)
    )
    return [to_json(row) for row in conn.execute(query).mappings()]


def one_organization(conn: Connection, organization_id: int) -> dict[str, Any]:
    fetch(conn, organizations, organization_id, "organization")
    return organization_rows(conn, organizations.c.id == organization_id)[0]


@router.get("")
def list_organizations(conn: Connection = Reading):
    return organization_rows(conn)


@router.get("/{organization_id}")
def read_organization(organization_id: int, conn: Connection = Reading):
    organization = one_organization(conn, organization_id)
    return {
        **organization,
        "contacts": contact_rows(conn, contacts.c.organization_id == organization_id),
        "deals": deal_rows(conn, deals.c.organization_id == organization_id),
    }


@router.post("", status_code=201)
def add_organization(new: OrganizationNew, conn: Connection = Writing):
    result = conn.execute(insert(organizations).values(**new.model_dump()))
    return one_organization(conn, result.inserted_primary_key[0])


@router.patch("/{organization_id}")
def edit_organization(
    organization_id: int, changes: OrganizationChanges, conn: Connection = Writing
):
    fetch(conn, organizations, organization_id, "organization")
    values = changes.model_dump(exclude_unset=True)
    values["updated_at"] = clock.now_utc()
    conn.execute(
        update(organizations).where(organizations.c.id == organization_id).values(**values)
    )
    return one_organization(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: Connection = Writing):
    fetch(conn, organizations, organization_id, "organization")
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
