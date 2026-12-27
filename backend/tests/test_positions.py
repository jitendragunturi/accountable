import pytest


@pytest.fixture
def board(api):
    """Three New deals, shown top to bottom as C, B, A, and one Qualified deal, Q."""
    org = api.organization()["id"]
    ids = {name: api.deal(name, org)["id"] for name in "ABC"}
    ids["Q"] = api.deal("Q", org, stage="Qualified")["id"]
    return ids


def column(api, stage):
    cards = sorted(
        (d for d in api.get("/deals") if d["stage"] == stage), key=lambda d: d["position"]
    )
    assert [d["position"] for d in cards] == list(range(len(cards))), "positions count from 0"
    return "".join(d["name"] for d in cards)


def move(api, board, name, stage, before=None):
    before_id = board[before] if before else None
    api.post(f"/deals/{board[name]}/move", stage=stage, before_id=before_id)


def test_new_deals_go_to_the_top(api, board):
    assert column(api, "New") == "CBA"


@pytest.mark.parametrize(
    ("name", "before", "expected"),
    [("A", "C", "ACB"), ("A", "B", "CAB"), ("C", None, "BAC"), ("B", "B", "CBA")],
)
def test_moving_within_a_column(api, board, name, before, expected):
    move(api, board, name, "New", before)
    assert column(api, "New") == expected


@pytest.mark.parametrize(("before", "expected"), [("Q", "BQ"), (None, "QB")])
def test_moving_to_another_column(api, board, before, expected):
    move(api, board, "B", "Qualified", before)
    assert column(api, "Qualified") == expected
    assert column(api, "New") == "CA"


def test_editing_the_stage_puts_the_card_at_the_top(api, board):
    api.patch(f"/deals/{board['A']}", stage="Qualified")
    assert column(api, "Qualified") == "AQ"
    assert column(api, "New") == "CB"


def test_editing_without_changing_the_stage_keeps_the_place(api, board):
    api.patch(f"/deals/{board['A']}", stage="New", name="A")
    assert column(api, "New") == "CBA"


def test_deleting_closes_the_gap(api, board):
    api.delete(f"/deals/{board['B']}")
    assert column(api, "New") == "CA"


def test_a_card_that_is_not_in_the_column_is_refused(api, board):
    api.refused("POST", f"/deals/{board['A']}/move", stage="New", before_id=board["Q"])
    assert column(api, "New") == "CBA"
