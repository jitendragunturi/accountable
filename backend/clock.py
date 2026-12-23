"""The one place that reads the clock, so tests can fix the time."""

from datetime import UTC, date, datetime


def now_utc() -> datetime:
    """The time now in UTC, without a zone, as the database stores it."""
    return datetime.now(UTC).replace(tzinfo=None)


def today() -> date:
    """The computer's local date."""
    return now_utc().replace(tzinfo=UTC).astimezone().date()
