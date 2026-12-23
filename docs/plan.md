# Plan: the Accountable MVP

This builds what `docs/spec.md` describes, to match mockup B (`docs/mockups/b-harbor.html`).

## Files that change

**Repo root**
- `package.json`, `package-lock.json`: npm workspace and the `dev`, `test` and `seed` commands
- `pyproject.toml`, `uv.lock`: Python 3.12, FastAPI, SQLAlchemy, uvicorn, pytest
- `scripts/setup.mjs`: runs before `dev` and `test`; installs what's missing, using only Node's built-in modules
- `scripts/dev.mjs`: checks ports 8000 and 5173 are free, starts both servers, prints the address, stops both together
- `.gitignore`: add `data/`

**`backend/`**
- `main.py` (app and startup), `db.py` (connection, foreign keys on), `tables.py`, `schemas.py` (validation and messages)
- `stages.py`: the only place for stage rules, used by adding, editing and moving
- `routes/`: `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`
- `sample_data.py`, `seed.py` (count, ask, reset, `--empty`, `--yes`), `tests/`

**`frontend/src/`**
- `theme.css` (brand colors and bundled fonts), `lib/` (API client, money and date formats, stage list, board sums)
- `components/`: sidebar, data table, side form panel, delete dialog, timeline, stage label, charts, and shadcn/ui controls
- `pages/`: dashboard, organizations, contacts, deals, pipeline, the three record pages, not found
- Unit tests sit beside the code they test

**`e2e/`**: Playwright config, one test file per area, and a script that fills a full-size database

**`docs/STATUS.md`**: how to run the app and what's done. `README.md` stays as it is.

## Order of work

There are eight phases. A phase is finished when its tests pass, all earlier tests still pass, and the app starts. The full wording of each test is under Proof.

### Phase 1: Skeleton

- **Build:** the commands, both servers, the `/api` proxy, theme, fonts, sidebar and empty pages.
- **Tests that must pass:** one of each kind under `npm test`: the backend answers, the sidebar shows five sections, and each section opens in Chrome.

### Phase 2: Data and rules

- **Build:** tables, validation, stage rules, card positions, deleting, timelines and all record routes.
- **Tests that must pass:** backend tests for records, stages, closing and reopening, timeline entries, positions, deleting and timeline order.

### Phase 3: Sample data and reset

- **Build:** sample data added once, on first start, and the `seed` command with its options.
- **Tests that must pass:** backend tests for seed, and for the sample data having everything the spec lists.

### Phase 4: Tables and forms

- **Build:** the shared data table, form panel and delete dialog, on Organizations first. I'll show you that table before copying it to Contacts and Deals.
- **Tests that must pass:**
  - Frontend tests for money, dates and late deals, table search and sorting, form messages, and delete wording
  - End-to-end tests for add, search, sort, edit, delete and refresh in all three tables, the contact filter, the Back button, and stopping and starting the app

### Phase 5: Record pages and timelines

- **Build:** the three record pages; logging, editing and deleting activities; follow-ups; a contact's timeline including their deals.
- **Tests that must pass:**
  - Frontend tests for overdue follow-ups
  - End-to-end tests for linked records, and for logging an activity and seeing it on both timelines

### Phase 6: Pipeline

- **Build:** the board, drag and drop, keyboard moves, totals that change at once, and going back if saving fails.
- **Tests that must pass:**
  - Frontend tests for board and column totals, and where a dropped card lands
  - End-to-end tests for dragging by mouse and keyboard, a failed save, adding a deal in a column, and the "Late" badge
- **Also:** measure dragging with 1,000 deals.

### Phase 7: Dashboard

- **Build:** the figures in the backend first, checked against sums done by hand, then the screen.
- **Tests that must pass:**
  - Backend tests for every dashboard figure
  - End-to-end tests for winning a deal, marking a follow-up done and undoing it, and sample data showing in every section

### Phase 8: Finish

- **Build:** loading, empty and error states, and fixes from comparing every screen with mockup B.
- **Tests that must pass:** end-to-end tests for speed at full size and no requests leaving the computer, then the whole of `npm test`.
- **Also:** the checks by hand listed under Proof.

The dashboard comes late because it reads everything else. The pipeline comes before it because it's the riskiest screen.

## Risks

- **Riskiest: dragging cards.** Screen and database can disagree after quick moves. Saves for the board run one at a time, the server renumbers in one transaction, and a failure reloads the board.
- **Stage rules drifting apart.** Three routes change a stage. All go through `stages.py`, and the same tests run against each route.
- **Dates.** "Today" is local but times are stored in UTC, so late evenings can go wrong. Tests fix the clock near midnight and at a month's end.
- **Losing real data.** Tests must never open `data/accountable.db`. They set their own database path, and refuse to run if it points there.
- **Windows.** Starting and stopping two servers differs there. The scripts avoid shell syntax, but I can only run them on this Mac, so Windows and Linux need a real check.
- **New major versions.** TanStack Table 9 and TypeScript 7 are recent. Read their current docs before use, and pin exact versions.
- **A slow board at 1,000 deals.** Measure in phase 6. If dragging stutters, draw only the cards in view.
- **Screens with no mockup.** Tables, record pages and forms follow B's style. I'll show you the first table in phase 4 before copying it.
- **Decided against:** an upgrade tool for the database (not in the MVP), searching on the server (1,000 rows is fine in the browser), and hand-made charts or drag and drop.

## Proof

`npm test` runs everything below and fails if any test fails.

**Backend unit tests (pytest)**
- Records: required fields, email, website, whole dollars of 0 or more, probability 0 to 100, no future activity dates
- Stages, through add, edit and move: usual probability, one set by hand, fixed at 100% or 0% when closed
- Closing sets today's date; reopening restores the expected date; Won makes the contact a customer; reopening doesn't undo that
- Timeline entry on a stage change only, never on adding or moving within a column
- Positions: top, middle, end, another column, and new deals at the top
- Deleting each kind of record: what stays, what goes, and the counts shown
- Timelines: order, and a contact's including their deals
- Dashboard: every figure against a small hand-worked set, empty months, and the funnel for skipped, lost, reopened and added-as-Lost deals
- Seed: added once, stays deleted, `--empty`, `--yes`, "no" changes nothing
- Sample data: a won deal in each of the last 12 months, every stage and status, late deals, and follow-ups overdue, due today and coming up

**Frontend unit tests (Vitest)**
- Money, date, late and overdue formats
- Board and column totals, and where a dropped card lands
- Table search, sorting with blanks last, stage order, status filter and counts
- Form messages, and stage choice filling in probability and close date
- Delete dialog wording for one, many and none

**End-to-end tests (Playwright, in Chrome)**
- Every section shows sample data, and no test leaves an error in the console
- Organizations, contacts and deals: add, search, sort, edit, delete, refresh
- Changes survive stopping and starting the app
- Contact filter, linked records, Back button keeping the search
- Drag between columns and within one, by mouse and keyboard, then refresh; totals change at once; a failed save goes back
- Add a deal in a column; late deals show a badge
- Log an activity and follow-up, see it on both timelines and the dashboard, mark it done, undo
- Winning a deal changes the dashboard
- Full-size data meets the spec's speed limits; no request leaves the computer

**By hand**
- Start from a fresh copy of the repo with the one command
- Compare every screen with mockup B and the brand skill
- Use every section and action as a salesperson would, and report anything not checked
