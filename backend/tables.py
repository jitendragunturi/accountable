from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    and_,
    column,
    or_,
)

from backend import clock

metadata = MetaData()

# SQLite raises an error for any larger number
LARGEST_ID = 2**63 - 1


def _common() -> list[Column]:
    return [
        Column("id", Integer, primary_key=True),
        Column("created_at", DateTime, nullable=False, default=lambda: clock.now_utc()),
        Column("updated_at", DateTime, nullable=False, default=lambda: clock.now_utc()),
    ]


def _link(name: str, target: str, ondelete: str, nullable: bool = True) -> Column:
    return Column(name, ForeignKey(target, ondelete=ondelete), nullable=nullable, index=True)


organizations = Table(
    "organizations",
    metadata,
    *_common(),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", String),
)

contacts = Table(
    "contacts",
    metadata,
    *_common(),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("status", String, nullable=False),
    _link("organization_id", "organizations.id", "SET NULL"),
)

deals = Table(
    "deals",
    metadata,
    *_common(),
    Column("name", String, nullable=False),
    _link("organization_id", "organizations.id", "SET NULL"),
    _link("contact_id", "contacts.id", "SET NULL"),
    Column("stage", String, nullable=False),
    Column("furthest_stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("expected_close_date", Date),
    Column("closed_on", Date),
    Column("position", Integer, nullable=False),
)

activities = Table(
    "activities",
    metadata,
    *_common(),
    Column("type", String, nullable=False),
    _link("contact_id", "contacts.id", "CASCADE"),
    _link("deal_id", "deals.id", "CASCADE"),
    Column("description", String, nullable=False),
    Column("happened_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    CheckConstraint(
        or_(
            and_(column("contact_id").is_not(None), column("deal_id").is_(None)),
            and_(column("contact_id").is_(None), column("deal_id").is_not(None)),
        ),
        name="one_link",
    ),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    *_common(),
    _link("deal_id", "deals.id", "CASCADE", nullable=False),
    Column("from_stage", String, nullable=False),
    Column("to_stage", String, nullable=False),
    Column("changed_at", DateTime, nullable=False),
)

app_state = Table(
    "app_state",
    metadata,
    *_common(),
    Column("sample_data_added", Boolean, nullable=False),
)
