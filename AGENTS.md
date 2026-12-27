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

## Checks

Run `npm run check` before calling a piece of work finished. It checks formatting, lint (complexity at most 15 per function), types and secrets, then runs `npm test`, and fails if anything does. Don't weaken a rule to make it pass; if a rule doesn't suit, ask first.

- `npm run check:quick`: the same without the end-to-end tests, for use while working
- `npm run format`: fixes the formatting

Hooks run some of this for you:

- On `git commit`, the staged files are formatted, then lint, types and gitleaks run (`lefthook.yml`). No tests
- When a coding agent's turn ends, `npm run check:quick` runs. A failure comes back once, to be fixed
- A coding agent may not edit `.env`. Ask the user to change it

The last two are set up for Claude Code, in `.claude/settings.json` and `scripts/hooks/`.

## Testing

`npm test` runs all the unit and end-to-end tests and fails if any of them fail, or if unit test coverage of the backend or frontend is under 80%. It uses its own ports and database, so the app can stay open.

It finds tests in `backend/tests/test_*.py`, `*.test.ts(x)` in `frontend/src/`, and `e2e/*.spec.ts`.
