# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/spec.md`: the product. A change that alters what the product does updates it
- `docs/changes/<branch name>/`: each change has a folder with its `intent.md` and `plan.md`. Only read the folder for the current change, named after the current git branch
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how to write code here. Follow it
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` runs all the unit and end-to-end tests and fails if any of them fail. Run it before calling a piece of work finished. It uses its own ports and database, so the app can stay open.

It finds tests in `backend/tests/test_*.py`, `*.test.ts(x)` in `frontend/src/`, and `e2e/*.spec.ts`.
