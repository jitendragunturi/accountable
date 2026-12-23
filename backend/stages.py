"""The only place for stage rules, used by adding, editing and moving a deal."""

from collections.abc import Mapping
from datetime import date
from typing import Any

from backend.errors import RuleError

STAGES = ("New", "Qualified", "Proposal", "Negotiation", "Won", "Lost")
OPEN_STAGES = STAGES[:4]
CLOSED_STAGES = STAGES[4:]
USUAL_PROBABILITY = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}


def stage_fields(
    before: Mapping[str, Any] | None,
    stage: str,
    sent: Mapping[str, Any],
    today: date,
) -> dict[str, Any]:
    """The columns that follow from a deal being at `stage`.

    `before` is the deal as it is now, or None for a new one. `sent` holds what was
    entered in the same edit; only `probability` and `close_date` matter here.
    """
    changed = before is None or before["stage"] != stage
    expected = before["expected_close_date"] if before else None
    closed_on = before["closed_on"] if before else None

    if stage in CLOSED_STAGES:
        probability = USUAL_PROBABILITY[stage]
        entered = sent.get("close_date")
        if entered is not None:
            if entered > today and entered != closed_on:
                raise RuleError("close_date", "A closed deal's close date can't be in the future")
            closed_on = entered
        elif changed:
            closed_on = today
        elif "close_date" in sent:
            raise RuleError("close_date", "Enter the close date")
    else:
        # Reopening keeps the expected date from before the deal closed
        if "close_date" in sent:
            expected = sent["close_date"]
        closed_on = None
        if sent.get("probability") is not None:
            probability = sent["probability"]
        elif changed:
            probability = USUAL_PROBABILITY[stage]
        else:
            probability = before["probability"]

    furthest = before["furthest_stage"] if before else OPEN_STAGES[0]
    if stage in OPEN_STAGES:
        furthest = max(furthest, stage, key=OPEN_STAGES.index)

    return {
        "stage": stage,
        "furthest_stage": furthest,
        "probability": probability,
        "expected_close_date": expected,
        "closed_on": closed_on,
    }
