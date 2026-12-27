# Status

## Running the app

Needs Node.js 24 or later and uv, plus Google Chrome for the tests and [gitleaks](https://github.com/gitleaks/gitleaks) for the checks. The first start needs the internet to install libraries.

- `npm run dev`: start the app, then open the address it prints (http://127.0.0.1:5173)
- `npm test`: run all the tests, on ports and a database of their own
- `npm run check`: every check, then the tests. `npm run check:quick` leaves out the end-to-end tests
- `npm run format`: fix the formatting
- `npm run seed`: reset to the sample data (asks first). `-- --empty` leaves no records, `-- --yes` skips the question

Your data is kept in `data/accountable.db`.

## Done

The MVP is built, with mockup B. `docs/spec.md` describes the product as it stands. Each change's intent and plan are in `docs/changes/<branch name>/`. Code is written and reviewed against `docs/STANDARDS.md`.

`npm run check` enforces formatting, lint, complexity, types, secrets and 80% unit test coverage. It was added with fixes for what it found and for problems from the review: the backend now checks the host name, very large record numbers no longer crash it, the Stage control on a deal saves only a deliberate choice, and form errors with no field are shown.

Three hooks are in place: a lefthook pre-commit hook, and Claude Code hooks that run `npm run check:quick` when a turn ends and refuse edits to `.env`. `docs/spec.md` says what each does.

CI is set up in `.github/workflows/ci.yml`: every push runs gitleaks and then `npm run check`.

The dashboard and pipeline were compared with mockup B at 1440px wide and the differences fixed. Kept on purpose:

- Board columns show a thin scrollbar, so it's clear they scroll
- Board headings are smaller below 1440px, so they stay clear of the "+" button
- The figures and names are the app's own sample data

## Not checked

- The CI workflow on GitHub itself: it has been rehearsed on a Mac, from a fresh clone, but hasn't run yet
- Windows and Linux
- Safari, Firefox and Edge
- Use by a real salesperson

## Known limits

- ESLint is held at version 9, which is no longer supported, until the accessibility plugin accepts version 10
- ESLint reads TypeScript through TypeScript 6, installed beside TypeScript 7, which `tsc` uses
- With 1,000 deals, the board pauses for about 0.15 s after a card is dropped
- "Revenue won" and "Deals won" on the dashboard link to all won deals, newest first, as the deals table has no month filter
- Nothing upgrades the database when its structure changes, and `npm run seed` doesn't either. An upgrade path is needed before real data has to survive one
