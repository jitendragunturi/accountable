# Status

## Running the app

Needs Node.js 24 or later, uv, and Google Chrome for the tests. The first start needs the internet to install libraries.

- `npm run dev`: start the app, then open the address it prints (http://127.0.0.1:5173)
- `npm test`: run all the tests, on ports and a database of their own
- `npm run seed`: reset to the sample data (asks first). `-- --empty` leaves no records, `-- --yes` skips the question

Your data is kept in `data/accountable.db`.

## Done

The MVP is built, with mockup B. `docs/spec.md` describes the product as it stands. Each change's intent and plan are in `docs/changes/<branch name>/`. Code is written and reviewed against `docs/STANDARDS.md`.

The dashboard and pipeline were compared with mockup B at 1440px wide and the differences fixed. Kept on purpose:

- Board columns show a thin scrollbar, so it's clear they scroll
- Board headings are smaller below 1440px, so they stay clear of the "+" button
- The figures and names are the app's own sample data

## Not checked

- Windows and Linux
- Safari, Firefox and Edge
- Use by a real salesperson

## Known limits

- With 1,000 deals, the board pauses for about 0.15 s after a card is dropped
- "Revenue won" and "Deals won" on the dashboard link to all won deals, newest first, as the deals table has no month filter
- Nothing upgrades the database when its structure changes, and `npm run seed` doesn't either. An upgrade path is needed before real data has to survive one
