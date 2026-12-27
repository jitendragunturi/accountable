"""What can be sent to the API, and the message for each way it can be wrong."""

import re
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, AwareDatetime, BaseModel, BeforeValidator, Field

from backend import clock
from backend.tables import LARGEST_ID

# Used when a value is missing or of the wrong kind. Our own checks carry their own message.
FIELD_MESSAGES = {
    "name": "Enter a name",
    "description": "Enter a description",
    "organization_id": "Choose an organization",
    "contact_id": "Choose a contact",
    "deal_id": "Choose a deal",
    "before_id": "That card has moved. Try again",
    "status": "Choose Lead, Qualified or Customer",
    "stage": "Choose a stage",
    "type": "Choose Note, Call or Email",
    "value": "Enter a whole number of dollars, 0 or more",
    "probability": "Enter a whole number from 0 to 100",
    "close_date": "Enter a date",
    "follow_up_date": "Enter a date",
    "happened_at": "Enter a date and time",
}

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["Lead", "Qualified", "Customer"]
ActivityType = Literal["Note", "Call", "Email"]


def _trim(value: object) -> object:
    return value.strip() if isinstance(value, str) else value


def _blank_to_none(value: object) -> object:
    value = _trim(value)
    return None if value == "" else value


def _required(label: str):
    def check(value: str) -> str:
        if not value:
            raise ValueError(label)
        return value

    return Annotated[str, BeforeValidator(_trim), AfterValidator(check)]


def _email(value: str | None) -> str | None:
    if value is not None and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
        raise ValueError("Enter an email address such as name@example.com")
    return value


def _website(value: str | None) -> str | None:
    if value is None or value.lower().startswith(("http://", "https://")):
        return value
    return f"https://{value}"


def _not_in_future(value: datetime) -> datetime:
    try:
        value = value.astimezone(UTC).replace(tzinfo=None)
    except OverflowError:
        # At either end of the calendar, changing time zone goes past it
        raise ValueError("Enter a date and time") from None
    if value > clock.now_utc() + timedelta(minutes=1):
        raise ValueError("Enter a time that isn't in the future")
    return value


Name = _required("Enter a name")
Description = _required("Enter a description")
Text = Annotated[str | None, BeforeValidator(_blank_to_none)]
Email = Annotated[Text, AfterValidator(_email)]
Website = Annotated[Text, AfterValidator(_website)]
RecordId = Annotated[int, Field(ge=1, le=LARGEST_ID)]
Value = Annotated[int, Field(ge=0, le=1_000_000_000_000)]
Probability = Annotated[int, Field(ge=0, le=100)]
OptionalDate = Annotated[date | None, BeforeValidator(_blank_to_none)]
PastMoment = Annotated[AwareDatetime, AfterValidator(_not_in_future)]

# In the "Changes" models a field left out stays as it is. The default is never read or
# checked, so it can stand in for any type, and sending null for a required field is still
# an error.
LEFT_OUT: Any = None


class OrganizationNew(BaseModel):
    name: Name
    website: Website = None
    industry: Text = None
    notes: Text = None


class OrganizationChanges(OrganizationNew):
    name: Name = LEFT_OUT


class ContactNew(BaseModel):
    name: Name
    email: Email = None
    phone: Text = None
    job_title: Text = None
    organization_id: RecordId | None = None
    status: Status = "Lead"


class ContactChanges(ContactNew):
    name: Name = LEFT_OUT
    status: Status = LEFT_OUT


class DealNew(BaseModel):
    name: Name
    organization_id: RecordId
    contact_id: RecordId | None = None
    stage: Stage = "New"
    value: Value
    probability: Probability | None = None
    close_date: OptionalDate = None


class DealChanges(BaseModel):
    name: Name = LEFT_OUT
    organization_id: RecordId | None = None
    contact_id: RecordId | None = None
    stage: Stage = LEFT_OUT
    value: Value = LEFT_OUT
    probability: Probability = LEFT_OUT
    close_date: OptionalDate = None


class DealMove(BaseModel):
    stage: Stage
    before_id: RecordId | None


class ActivityNew(BaseModel):
    type: ActivityType
    contact_id: RecordId | None = None
    deal_id: RecordId | None = None
    description: Description
    happened_at: PastMoment | None = None
    follow_up_date: OptionalDate = None
    done: bool = False


class ActivityChanges(BaseModel):
    type: ActivityType = LEFT_OUT
    description: Description = LEFT_OUT
    happened_at: PastMoment = LEFT_OUT
    follow_up_date: OptionalDate = None
    done: bool = LEFT_OUT
