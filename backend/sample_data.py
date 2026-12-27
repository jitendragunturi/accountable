"""Made-up records, dated relative to today so every screen always has something to show."""

import random
from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise
from typing import Any, NamedTuple

from sqlalchemy import Connection, Table, insert

from backend import clock
from backend.stages import OPEN_STAGES, USUAL_PROBABILITY
from backend.tables import activities, contacts, deals, organizations, stage_changes

ORGANIZATIONS = {
    "Manufacturing": [
        "Northfield Fabrication",
        "Ironbark Tools",
        "Copperline Plastics",
        "Vale Precision",
    ],
    "Retail": ["Juniper Market", "Hollow Oak Stores", "Saltbox Home", "Brightway Outfitters"],
    "Healthcare": ["Cedar Ridge Clinics", "Harbor Dental Group", "Meadowlark Care"],
    "Logistics": ["Bluewater Freight", "Summit Couriers", "Redgate Warehousing"],
    "Construction": ["Stonebridge Builders", "Kestrel Roofing", "Fernwood Civil"],
    "Education": ["Lakeside Academy", "Orchard Learning Trust", "Pinecrest College"],
    "Hospitality": ["The Gilded Heron", "Amberlight Hotels", "Tidewater Catering"],
    "Technology": ["Quillon Systems", "Larkspur Software"],
}

FIRST_NAMES = [
    "Priya", "Tom", "Grace", "Daniel", "Mei", "Helen", "Omar", "Lucia", "Ben", "Aisha",
    "Marcus", "Ingrid", "Ravi", "Sofia", "Kwame", "Elena", "Jonah", "Farah", "Luis", "Nadia",
]  # fmt: skip
LAST_NAMES = [
    "Nair", "Alder", "Okafor", "Reyes", "Tanaka", "Marsh", "Haddad", "Romano", "Whitlock",
    "Bello", "Lindqvist", "Varga", "Castell", "Ahmed", "Mercer", "Novak", "Ferreira",
]  # fmt: skip
JOB_TITLES = [
    "Operations Manager", "Finance Director", "Office Manager", "Purchasing Lead",
    "Managing Director", "Facilities Manager", "IT Manager", "Head of Sales",
]  # fmt: skip
DEAL_NAMES = [
    "Workshop equipment",
    "Office move",
    "Greenhouse controls",
    "Cold storage units",
    "Support plan",
    "Regional rollout",
    "Fleet tracking trial",
    "Booking system",
    "Loading dock upgrade",
    "Delivery vans",
    "Packing line upgrade",
    "Service contract",
    "Store refit",
    "Classroom tablets",
    "Branch network refresh",
    "Safety training",
    "Point of sale terminals",
    "Solar panel survey",
    "Uniform supply",
    "Kitchen refit",
    "Security cameras",
    "Phone system",
    "Annual maintenance",
    "Shelving and racking",
    "Warehouse sensors",
    "Patient check-in desks",
    "Menu boards",
    "Site survey package",
    "Staff training days",
    "Event hire, spring",
    "Night security",
    "Payroll service",
    "Barn conversion",
    "Website rebuild",
    "Lobby furniture",
    "Dock scheduling",
    "Reception refit",
    "Production line sensors",
    "Meeting room screens",
    "Stock control system",
    "Lighting upgrade",
    "Visitor passes",
    "Catering trolleys",
    "Forklift lease",
    "Roof inspection",
    "Laptop refresh",
    "Heating controls",
    "Signage package",
    "Waste compactor",
    "Time clock rollout",
    "Backup power units",
    "Air filtration",
    "Label printers",
    "Sports hall flooring",
    "Laundry equipment",
    "Route planning",
    "Door access system",
    "Archive scanning",
    "Conference package",
    "Cleaning contract",
    "Ramp and handrails",
    "Freezer replacement",
    "Water coolers",
    "Parking barriers",
    "Help desk setup",
    "Bike shelters",
    "Printer fleet",
    "Pallet wrappers",
    "Furniture for new floor",
    "Winter gritting",
]

LOGGED = {
    "Note": [
        "Budget is approved for the first phase",
        "Wants a price for two more sites",
        "Prefers to be contacted in the morning",
        "Comparing us with their current supplier",
        "The finance team signs off above $25,000",
        "Their budget year starts in April",
        "Deliveries need two days' notice",
        "A new site opens in the summer",
        "Asked about a longer warranty",
    ],
    "Call": [
        "Talked through delivery dates",
        "Left a message with the front desk",
        "First call, keen to see a demo",
        "Went over the open questions",
        "Agreed the next steps",
        "Checked who else needs to be involved",
        "Answered questions about installation",
        "Caught up after their board meeting",
    ],
    "Email": [
        "Sent the updated proposal",
        "Introduced the support team",
        "Shared the product sheet",
        "Confirmed the site visit",
        "Sent references from two customers",
        "Sent the price list",
        "Followed up with the meeting notes",
        "Shared the delivery schedule",
    ],
}
FOLLOW_UPS = [
    # (days from today, type, what to do)
    (-5, "Call", "Call back about the revised price"),
    (-2, "Email", "Send the signed plans"),
    (-1, "Call", "Ask who signs off the budget"),
    (0, "Email", "Send final contract terms"),
    (0, "Call", "Confirm the start date"),
    (2, "Note", "Prepare the rollout timeline"),
    (5, "Call", "Check the trial went well"),
    (9, "Email", "Share the case study"),
    (13, "Note", "Book the site visit"),
]

# The latest things to happen, so recent activity is a mix: (days ago, type, what)
RECENT = [
    (0, "Call", "Talked through delivery dates"),
    (0, "Email", "Sent the updated proposal"),
    (1, "Note", "Budget is approved for the first two sites"),
    (1, "Call", "Left a message with the front desk"),
    (2, "Email", "Introduced the support team"),
    (3, "Note", "Wants a price for four more stores"),
    (4, "Call", "First call, keen to see a demo"),
    (5, "Email", "Confirmed the site visit"),
]

# Won deals in each of the last 12 months, this month first
WINS_BY_MONTH = [3, 3, 4, 3, 2, 3, 4, 2, 3, 2, 3, 2]
OPEN_COUNTS = {"New": 6, "Qualified": 5, "Proposal": 5, "Negotiation": 4}
LATE_DEALS = 4
LOST_DEALS = 16
ACTIVITY_COUNT = 180


Record = dict[str, Any]


class _Plan(NamedTuple):
    """Where a deal ends up, decided before the deal itself is made up."""

    stage: str
    furthest_stage: str
    closed_on: date | None
    expected_close_date: date
    created_on: date


def _moment(day: date, hour: int, minute: int = 0) -> datetime:
    """A local time on `day` as stored UTC, never later than now."""
    local = datetime.combine(day, time(hour, minute)).astimezone(UTC)
    return min(local.replace(tzinfo=None), clock.now_utc())


def _month_start(today: date, months_ago: int) -> date:
    index = today.year * 12 + today.month - 1 - months_ago
    return date(index // 12, index % 12 + 1, 1)


def _organizations(rng: random.Random, today: date) -> list[Record]:
    rows = []
    for industry, names in ORGANIZATIONS.items():
        for name in names:
            slug = "".join(c for c in name.lower() if c.isalnum())
            created = _moment(today - timedelta(days=rng.randint(380, 500)), 10)
            rows.append(
                {
                    "id": len(rows) + 1,
                    "name": name,
                    "website": f"https://{slug}.example.com",
                    "industry": industry,
                    "notes": None,
                    "created_at": created,
                    "updated_at": created,
                }
            )
    rows[0]["notes"] = "Orders in spring and autumn. Ask for the loading bay entrance."
    return rows


def _contacts(rng: random.Random, today: date) -> list[Record]:
    names = rng.sample([(f, l) for f in FIRST_NAMES for l in LAST_NAMES], 60)
    rows = []
    for number, (first, last) in enumerate(names):
        # Everyone gets one contact first, then the rest are spread around
        organization_id = number + 1 if number < 25 else rng.randint(1, 25)
        created = _moment(today - timedelta(days=rng.randint(100, 370)), 11)
        rows.append(
            {
                "id": number + 1,
                "name": f"{first} {last}",
                "email": f"{first}.{last}@example.com".lower(),
                "phone": f"(212) 555-01{number:02d}",
                "job_title": rng.choice(JOB_TITLES),
                "status": "Qualified" if number % 3 == 0 else "Lead",
                "organization_id": organization_id,
                "created_at": created,
                "updated_at": created,
            }
        )
    return rows


def _won_plans(rng: random.Random, today: date) -> list[_Plan]:
    plans = []
    for months_ago, wins in enumerate(WINS_BY_MONTH):
        start = _month_start(today, months_ago)
        end = today if months_ago == 0 else _month_start(today, months_ago - 1) - timedelta(days=1)
        for _ in range(wins):
            closed = start + timedelta(days=rng.randint(0, (end - start).days))
            created = closed - timedelta(days=rng.randint(30, 80))
            plans.append(_Plan("Won", "Negotiation", closed, closed, created))
    return plans


def _lost_plans(rng: random.Random, today: date) -> list[_Plan]:
    plans = []
    for _ in range(LOST_DEALS):
        closed = today - timedelta(days=rng.randint(1, 340))
        created = closed - timedelta(days=rng.randint(20, 70))
        plans.append(_Plan("Lost", rng.choice(OPEN_STAGES), closed, closed, created))
    return plans


def _open_plans(rng: random.Random, today: date) -> list[_Plan]:
    stages = [stage for stage, count in OPEN_COUNTS.items() for _ in range(count)]
    rng.shuffle(stages)
    plans = []
    for number, stage in enumerate(stages):
        if number < LATE_DEALS:
            expected = today - timedelta(days=3 + number * 6)
        else:
            # Spread across the next three months
            expected = today + timedelta(days=2 + (number - LATE_DEALS) * 88 // 15)
        created = today - timedelta(days=rng.randint(30, 90))
        plans.append(_Plan(stage, stage, None, expected, created))
    return plans


def _deal_plans(rng: random.Random, today: date) -> list[_Plan]:
    """Oldest first."""
    plans = _won_plans(rng, today) + _lost_plans(rng, today) + _open_plans(rng, today)
    return sorted(plans, key=lambda plan: plan.created_on)


def _stages_passed(rng: random.Random, plan: _Plan) -> list[str]:
    path = list(OPEN_STAGES[: OPEN_STAGES.index(plan.furthest_stage) + 1])
    if len(path) > 2 and rng.random() < 0.2:
        path.pop(rng.randint(1, len(path) - 2))  # some deals skip a stage
    if plan.closed_on:
        path.append(plan.stage)
    return path


def _stage_changes(rng: random.Random, today: date, deal_id: int, plan: _Plan) -> list[Record]:
    path = _stages_passed(rng, plan)
    last_day = plan.closed_on or today - timedelta(days=rng.randint(0, 9))
    span = max((last_day - plan.created_on).days, 0)
    changes = []
    for step, (from_stage, to_stage) in enumerate(pairwise(path), start=1):
        day = plan.created_on + timedelta(days=span * step // (len(path) - 1))
        changed = _moment(day, 9 + step, rng.randint(0, 59))
        changes.append(
            {
                "deal_id": deal_id,
                "from_stage": from_stage,
                "to_stage": to_stage,
                "changed_at": changed,
                "created_at": changed,
                "updated_at": changed,
            }
        )
    return changes


def _deal(rng: random.Random, plan: _Plan, changes: list[Record]) -> Record:
    """The columns that follow from the plan and its history."""
    created_at = _moment(plan.created_on, 9)
    return {
        "stage": plan.stage,
        "furthest_stage": plan.furthest_stage,
        "value": rng.randrange(12_000, 95_000, 500),
        "probability": USUAL_PROBABILITY[plan.stage],
        # A closed deal remembers the date it was expected to close
        "expected_close_date": plan.expected_close_date,
        "closed_on": plan.closed_on,
        "position": 0,
        "created_at": created_at,
        "updated_at": max([created_at, *(change["changed_at"] for change in changes)]),
    }


def _deals(
    rng: random.Random, today: date, contact_rows: list[Record]
) -> tuple[list[Record], list[Record]]:
    """The deals and their stage changes. A contact whose deal is won becomes a customer."""
    people: dict[int, list[Record]] = {}
    for contact in contact_rows:
        people.setdefault(contact["organization_id"], []).append(contact)

    plans = _deal_plans(rng, today)
    names = rng.sample(DEAL_NAMES, len(plans))
    deal_rows, change_rows = [], []
    for number, (plan, name) in enumerate(zip(plans, names, strict=True)):
        deal_id = number + 1
        organization_id = rng.randint(1, 25)
        # A few deals have no main contact yet
        contact = None if number % 17 == 5 else rng.choice(people[organization_id])
        if contact and plan.stage == "Won":
            contact["status"] = "Customer"
        changes = _stage_changes(rng, today, deal_id, plan)
        change_rows += changes
        deal_rows.append(
            {
                "id": deal_id,
                "name": name,
                "organization_id": organization_id,
                "contact_id": contact["id"] if contact else None,
                **_deal(rng, plan, changes),
            }
        )
    return deal_rows, change_rows


def _stack_cards(deal_rows: list[Record]) -> None:
    """Newest cards at the top of each column."""
    places: dict[str, int] = {}
    newest_first = sorted(
        deal_rows, key=lambda d: d["closed_on"] or d["created_at"].date(), reverse=True
    )
    for deal in newest_first:
        deal["position"] = places.get(deal["stage"], 0)
        places[deal["stage"]] = deal["position"] + 1


def _activity(
    kind: str,
    description: str,
    moment: datetime,
    *,
    deal_id: int | None = None,
    contact_id: int | None = None,
    follow_up: date | None = None,
    done: bool = False,
) -> Record:
    return {
        "type": kind,
        "contact_id": contact_id,
        "deal_id": deal_id,
        "description": description,
        "happened_at": moment,
        "follow_up_date": follow_up,
        "done": done,
        "created_at": moment,
        "updated_at": moment,
    }


def _open_follow_ups(rng: random.Random, today: date, open_deals: list[Record]) -> list[Record]:
    rows = []
    for deal, (days, kind, text) in zip(open_deals[::2], FOLLOW_UPS, strict=False):
        due = today + timedelta(days=days)
        logged = _moment(
            min(due, today) - timedelta(days=rng.randint(3, 9)), 14, rng.randint(0, 59)
        )
        rows.append(_activity(kind, text, logged, deal_id=deal["id"], follow_up=due))
    return rows


def _latest_activities(rng: random.Random, today: date, open_deals: list[Record]) -> list[Record]:
    rows = []
    for (days_ago, kind, text), deal in zip(RECENT, open_deals[1::2], strict=False):
        day = max(today - timedelta(days=days_ago), deal["created_at"].date())
        moment = _moment(day, rng.randint(9, 16), rng.randint(0, 59))
        rows.append(_activity(kind, text, moment, deal_id=deal["id"]))
    return rows


def _past_activity(
    rng: random.Random,
    today: date,
    number: int,
    deal_rows: list[Record],
    contact_rows: list[Record],
) -> Record:
    """`number` counts the activities made so far, to mix the links and follow-ups."""
    kind = rng.choice(list(LOGGED))
    text = rng.choice(LOGGED[kind])
    deal_id = contact_id = None
    if number % 4:  # three in four are on a deal
        deal = rng.choice(deal_rows)
        deal_id = deal["id"]
        start, end = deal["created_at"].date(), deal["closed_on"] or today
    else:
        contact = rng.choice(contact_rows)
        contact_id = contact["id"]
        start, end = contact["created_at"].date(), today
    day = start + timedelta(days=rng.randint(0, max((end - start).days, 0)))
    follow_up = day + timedelta(days=3) if number % 9 == 0 else None
    moment = _moment(day, rng.randint(9, 17), rng.randint(0, 59))
    return _activity(
        kind,
        text,
        moment,
        deal_id=deal_id,
        contact_id=contact_id,
        follow_up=follow_up,
        done=follow_up is not None,
    )


def _activities(
    rng: random.Random, today: date, deal_rows: list[Record], contact_rows: list[Record]
) -> list[Record]:
    open_deals = [d for d in deal_rows if d["stage"] in OPEN_STAGES]
    rows = _open_follow_ups(rng, today, open_deals)
    rows += _latest_activities(rng, today, open_deals)
    while len(rows) < ACTIVITY_COUNT:
        rows.append(_past_activity(rng, today, len(rows), deal_rows, contact_rows))
    return rows


def _add(conn: Connection, table: Table, rows: list[Record]) -> None:
    conn.execute(insert(table), rows)


def add_sample_data(conn: Connection) -> None:
    """Fills an empty database."""
    # Each step draws from the same generator, so their order decides what is made up
    rng = random.Random(20261223)
    today = clock.today()

    organization_rows = _organizations(rng, today)
    contact_rows = _contacts(rng, today)
    deal_rows, change_rows = _deals(rng, today, contact_rows)
    _stack_cards(deal_rows)
    activity_rows = _activities(rng, today, deal_rows, contact_rows)

    _add(conn, organizations, organization_rows)
    _add(conn, contacts, contact_rows)
    _add(conn, deals, deal_rows)
    _add(conn, stage_changes, change_rows)
    _add(conn, activities, activity_rows)
