# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` runs all the unit and end-to-end tests and fails if any of them fail. Run it before calling a piece of work finished. It uses its own ports and database, so the app can stay open.

It finds tests in `backend/tests/test_*.py`, `*.test.ts(x)` in `frontend/src/`, and `e2e/*.spec.ts`.
