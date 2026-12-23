# Status

## Running the app

Needs Node.js 24 or later, uv, and Google Chrome for the tests. The first start needs the internet to install libraries.

- `npm run dev`: start the app, then open the address it prints (http://127.0.0.1:5173)
- `npm test`: run all the tests, on ports and a database of their own
- `npm run seed`: reset to the sample data (asks first). `-- --empty` leaves no records, `-- --yes` skips the question

Your data is kept in `data/accountable.db`.

## Done

The MVP in `docs/spec.md` is built, following all eight phases of `docs/plan.md`, with mockup B.

## Not checked

- Windows and Linux
- Safari, Firefox and Edge
- Use by a real salesperson

## Known limits

- With 1,000 deals, the board pauses for about 0.15 s after a card is dropped
- "Revenue won" and "Deals won" on the dashboard link to all won deals, newest first, as the deals table has no month filter
- A change to the structure of the database needs `npm run seed`, which erases records. An upgrade path is needed before real data has to survive one

## Readings of the spec

- Winning a deal doesn't move up the furthest open stage it reached, so undoing a mistaken drag to Won leaves the funnel as it was
