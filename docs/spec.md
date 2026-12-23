# Spec: the Accountable MVP

The requirements and design for the MVP described in `docs/intent.md`, using the stack in `docs/TECH_STACK.md` and the brand skill in `.claude/skills/brand/`.

## Concerns

None are open. These were raised with the first draft, and the spec below follows each decision.

**Decided on December 23, 2026**

1. **Starting with real data.** The app starts full of sample data, and importing is out of scope. *Decision:* `npm run seed -- --empty` clears everything, so the salesperson can start with their own records. This is an addition to the intent. Importing is left for a later intent, so existing records have to be typed in.
2. **Resetting can destroy real work.** *Decision:* `npm run seed` says how many records it will delete and asks for "yes" first. A `--yes` option skips the question, for scripts.
3. **Five brand colors, six stages.** *Decision:* the first four stages take the brand's order, Won is a dark Sea Green, and Lost is a gray made from Midnight. Raspberry is kept for late, overdue and delete, so that a stage never looks like a problem.
4. **White text on Cerulean and Raspberry is hard to read when small.** The contrast is 4.0 to 1 and 3.6 to 1, below the usual minimum of 4.5 to 1. *Decision:* small white text goes on a darkened version of each. The exact brand colors are used for charts, icons and large shapes.
5. **The Won and Lost columns grow forever.** *Decision:* the board shows every deal, with each column scrolling on its own.

**Settled here, from the intent's open questions**

6. **Usual probability of close:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. These are common starting points and aren't based on our own sales.
7. **The funnel and a deal added directly as Lost:** it counts at New only, as nothing shows it got further.

**Worth knowing**

8. **"One command" still needs two installs.** Node.js and uv have to be on the computer already, and the first start needs the internet to download libraries. After that it works offline.
9. **Dragging a card to Won by mistake can be undone, except for the contact.** Dragging it back restores the stage's usual probability and the expected close date. The main contact stays a customer, as the intent says, and both moves stay in the timeline.

## Requirements

### Records

Every record has an id and the times it was created and last updated. Text is trimmed, and a required name can't be blank.

| Record | Field | Rules |
| --- | --- | --- |
| Organization | Name | Required |
| | Website | Optional. `https://` is added if left out |
| | Industry | Optional. Suggests industries already used, and accepts a new one |
| | Notes | Optional |
| Contact | Name | Required |
| | Email | Optional, must look like an email address |
| | Phone, Job title | Optional |
| | Organization | Optional |
| | Status | Lead, Qualified or Customer. Starts as Lead |
| Deal | Name | Required |
| | Organization | Required for a new deal |
| | Main contact | Optional. The organization's own contacts are listed first |
| | Stage | Required. Starts as New |
| | Value | Required. Whole US dollars, 0 or more |
| | Probability of close | Whole percentage, 0 to 100 |
| | Close date | Optional while open. Always set once Won or Lost |
| Activity | Type | Note, Call or Email |
| | Linked to | Exactly one contact or one deal |
| | Description | Required |
| | When | Required. Starts as now, and can't be in the future |
| | Follow-up date | Optional |
| | Done | Only applies with a follow-up date. Removing the date clears it |

An organization can be missing from an existing deal only because it was deleted. Such a deal can still be edited without choosing a new one, but an organization can't be removed from a deal by hand.

### Stages

The order is New, Qualified, Proposal, Negotiation, then Won or Lost. The first four are **open**; Won and Lost are **closed**. A deal can move from any stage to any other.

The same rules apply however the stage changes: dragging a card, editing the deal, or adding a deal at that stage.

- **Probability** becomes the new stage's usual figure, unless another is entered in the same edit. A closed deal's probability is fixed at 100% or 0%.
- **Close date**, on moving to Won or Lost, becomes today, unless another is entered in the same edit. It can be corrected later, but not to a future date.
- **Moving between Won and Lost** sets the close date to today again.
- **Reopening** a deal brings back the expected close date it had before it closed.
- **Timeline** gets an entry, such as "Moved from Proposal to Negotiation". Adding a deal, or moving a card within its column, doesn't create one. These entries can't be edited or deleted.
- **Main contact** becomes a customer when the deal is won, or is added as Won.

A deal is **late** when it's open and its close date is before today.

**Expected revenue** is value times probability, added up over open deals and then rounded to the nearest dollar.

### Deleting

Deleting opens a dialog that names the record and says exactly what will happen, with real numbers. It leaves out anything that doesn't apply.

| Delete | What happens | Example wording |
| --- | --- | --- |
| Organization | Contacts and deals stay, with no organization | "3 contacts and 2 deals will be kept, with no organization." |
| Contact | Deals stay, with no main contact. The contact's own activities are deleted | "2 deals will be kept, with no main contact. 4 activities will be deleted, including 1 open follow-up." |
| Deal | Its activities and stage history are deleted | "5 activities and the deal's stage history will be deleted." |
| Activity | Only the activity is deleted | "This activity will be deleted." |

### Dashboard

Months are calendar months, by close date. The month charts cover this month and the 11 before it, and include months with nothing won.

| Item | Shows |
| --- | --- |
| Four headline figures | Revenue won this month and deals won this month, each with last month's figure; open pipeline value, with the number of deals; expected revenue |
| Revenue won | **Line chart**, by month |
| Deals won | **Bar chart**, by month |
| Open pipeline | **Visual of the pipeline**: value and expected revenue at each open stage |
| Sales funnel | Total value of all deals that reached New, Qualified, Proposal, Negotiation and Won |
| Follow-ups | Every follow-up not marked done: overdue first, then today, then upcoming, earliest first. Each can be marked done, with an Undo |
| Recent activity | The latest 10 activities and stage changes, newest first |

**How the funnel counts.** An open or lost deal counts at each stage up to the furthest open stage it has reached, even if it has since moved back. A won deal counts at every stage. A deal that skipped a stage counts there too. A deal that is reopened no longer counts at Won.

Headline figures, stages, follow-ups and activities link to the records behind them.

### Organizations, Contacts and Deals

Each section is a table, with 50 rows to a page. Search matches any part of the text listed, ignoring case.

| Table | Columns | Search covers | First sorted by |
| --- | --- | --- | --- |
| Organizations | Name, Website, Industry, Contacts (count), Open deals (count), Open value | Name, website, industry | Name |
| Contacts | Name, Job title, Organization, Email, Phone, Status | All columns | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Name, organization, main contact, stage | Close date, earliest first |

- Every column sorts up and down from its heading. Stage sorts in pipeline order, and blanks always come last.
- Contacts has a filter for All, Lead, Qualified and Customer, each with a count.
- Clicking a row's name opens the record. Edit and Delete are on each row.
- Search, sort, filter and page are kept in the address, so the Back button and a refresh return to the same view.
- Late deals show a "Late" badge by the close date.

### Record pages

- **Organization:** its details and notes, its contacts and its deals. Contacts and deals can be added here with the organization filled in.
- **Contact:** their details, organization, deals and timeline.
- **Deal:** its details, organization, main contact and timeline. The stage can be changed here directly.

Each page has Edit and Delete. A **timeline** lists activities and stage changes, newest first, with a form at the top to log an activity. A contact's timeline includes entries from the deals they're currently the main contact for, each labelled with a link to its deal.

### Pipeline

- Six columns, one for each stage. Each card shows the deal's name, organization, value, probability and close date, plus a "Late" badge if it's late.
- The board's heading shows the total value and expected revenue of open deals.
- Each column's heading shows its number of deals, total value and expected revenue. Won and Lost show their number of deals and total value only, as nothing is left to expect.
- A card can be dropped at any place in any column and stays there. The keyboard can move cards too.
- Cards and figures change as soon as a card is dropped. If saving fails, the card goes back and a message says so.
- Each column has an "Add deal" button that opens the form at that stage. A new deal, or one whose stage was changed elsewhere, goes to the top of its column.
- Clicking a card opens the deal.

### Sample data

About 25 organizations in 8 industries, 60 contacts, 70 deals and 180 activities, with made-up names and `example.com` addresses. Dates are set relative to the day it's created, so there is always:

- at least one won deal in each of the last 12 months, and some lost ones
- deals at every stage, with stage history that matches
- open deals closing over the next three months, and 4 or 5 late ones
- follow-ups that are overdue, due today and due in the next two weeks

Sample data is added only when the database is first created. If the user deletes everything, it stays deleted.

### Quality

- **Speed:** with 1,000 each of organizations, contacts and deals, and 5,000 activities, pages show their data within 1 second, and searching, sorting and filtering respond within 200 milliseconds. Dragging stays smooth.
- **Offline:** fonts, icons and libraries are all served from the computer. Nothing is loaded from the internet.
- **Private:** the app only accepts connections from the computer it runs on, as there's no sign-in.
- **Accessible:** everything works by keyboard with a visible focus outline, text meets a contrast of 4.5 to 1, color is never the only signal, and animation respects the computer's reduced-motion setting.
- **Screens:** designed for 1440 by 900, and usable from 1280 wide. The current Chrome, Edge, Safari and Firefox.
- **Errors:** the browser's console has no errors in normal use.

### Not in the MVP

Everything the intent rules out. Also: undoing a delete, selecting several rows at once, filters other than contact status, and upgrading an existing database when its structure changes. That last one will be needed before the next release that changes the data, so that real records survive.

## Design

### Look

**Fonts.** Instrument Sans for headings and body, JetBrains Mono for money, percentages, counts and dates, and Instrument Serif for the tagline only. All three are bundled with the app.

**Colors**

| Use | Color |
| --- | --- |
| Page | `#F0F4F5` |
| Panels and cards | White, 16px rounded corners (13px on pipeline cards), no outline, a very soft shadow |
| Sidebar, the dashboard's top panel and the pipeline's totals | Midnight `#073B4C`, with white figures and Sea Mist `#CDD8DB` text |
| Overdue follow-up row | Pale Raspberry `#FDEBF0` |
| Text | Midnight `#073B4C` |
| Quieter text | `#4A6A76` |
| Main button | Sea Green `#06D6A0`, Midnight text |
| Links and small information text | Dark Cerulean `#0D6A89` |
| Delete button, "Late" and "Overdue" | Dark Raspberry `#C2224B`, white text |
| Outline of text boxes, on all four sides | `#6F8891` |

| Stage | Fill | Text on the fill | Small colored text on white |
| --- | --- | --- | --- |
| New | Sea Green `#06D6A0` | Midnight | `#04785A` |
| Qualified | Marigold `#FFC145` | Midnight | `#8A5A00` |
| Proposal | Coral `#F78C6B` | Midnight | `#A8431F` |
| Negotiation | Cerulean `#118AB2` | White, large text only | `#0D6A89` |
| Won | Dark Sea Green `#04785A` | White | `#04785A` |
| Lost | Gray `#8FA3AA` | Midnight | `#4A6A76` |

A stage keeps the same color everywhere, always with its name. On the dashboard's open pipeline and the board's column headings it's a solid block of the stage's fill. The Negotiation column heading uses Dark Cerulean `#0D6A89`, because its text is small. In tables, forms and record pages, a stage is a colored dot beside its name in Midnight. Contact statuses are dots too, with Marigold for Lead, Cerulean for Qualified and Sea Green for Customer. Charts with a single series use Sea Green for revenue and Cerulean for deals won. Pale colors such as Marigold don't stand out on white, so chart values are always labelled in Midnight.

**Avoid** colored edges on one side of a panel, a line across the top of the page, and gradients, apart from at most a faint one under the line chart.

**Words.** Short labels in plain business English: "Add deal", "Mark done", "No contacts yet". No exclamation marks and no emoji. Money is written as `$48,000` and never shortened without its currency, so `$48K` on a chart axis. Dates are written as `Jan 12, 2027`.

### Layout

A sidebar on the left holds the Accountable name and the five sections. The rest of the screen is the page: a title, its main action at the top right, then its panels.

**Chosen mockup: B, Harbor**, on December 23, 2026. See `docs/mockups/b-harbor.html`, with screenshots in `b-harbor-dashboard.png` and `b-harbor-pipeline.png`. The app should match it.

Why B:

- It makes the strongest first impression, and the intent asks for a visually stunning dashboard.
- Revenue and the open pipeline read at a glance, and overdue follow-ups stand out.
- Solid stage colors tie the dashboard and the board together.

A (Daylight) was calmer but plainer. C (Worklist) put the day's follow-ups first, at the cost of impact.

```
+----------+------------------------------------------------------+
| Account- |  Dashboard                                [Add deal] |
| able     |  [Revenue won this month  | Revenue won by month    ]|
|          |  [deals won, open, expected|       (line)           ]|
| Dashboard|                                                      |
| Organiz- |  Open pipeline                                       |
|  ations  |  [New     ] [Qualified ] [Proposal  ] [Negotiation  ]|
| Contacts |                                                      |
| Deals    |  [Follow-ups            ] [Sales funnel             ]|
| Pipeline |  [                      ] [Deals won by month: bars ]|
|          |  [Recent activity                                   ]|
| tagline  |                                                      |
+----------+------------------------------------------------------+
```

- **Dashboard:** one Midnight panel holds the four headline figures and the line chart, with revenue won this month the largest figure on the page. The open pipeline is four solid blocks, each with its number of deals, value and expected revenue. The funnel is drawn as a funnel, each slice as wide as its value.
- **Pipeline:** a Midnight strip shows the board's totals. Each column has a solid heading with a "+" button, labelled "Add deal" for screen readers and on hover. Cards lead with the deal's value.
- **Tagline:** "Every customer, in one place", in Instrument Serif at the foot of the sidebar.

The mockup only covers these two screens. The tables, record pages and forms follow the same style.

### Behavior

- Adding and editing open in a panel that slides in from the right, so the page stays in view. Problems are shown beside the field, in words that say how to fix them.
- Closing a form with unsaved changes asks first.
- In the deal form, choosing a stage fills in its probability, and its close date if Won or Lost, so the user can see and change them before saving.
- Saving, deleting and marking done show a short message at the bottom of the screen.
- Each page has a loading state, an empty state that says what to do next, a "no matches" state for searches, and an error state with "Try again". An unknown address shows a "Not found" page.

### How it's built

```
Browser: React app  -->  Vite, port 5173  -- /api -->  FastAPI, port 8000  -->  SQLite: data/accountable.db
```

Both servers listen on `127.0.0.1` only. `data/` is created on first start and isn't committed.

| Need | Library |
| --- | --- |
| Pages and addresses | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | `@hello-pangea/dnd`, made for boards like this one, with keyboard support built in |
| Styling and controls | Tailwind CSS, with shadcn/ui (Radix) dialogs, menus and form controls |
| Forms | React Hook Form with Zod |
| Icons and fonts | Lucide, Fontsource |

Tables load all their rows and then search, sort, filter and page in the browser, which is fast at this size and keeps the backend simple.

### Database

| Table | Columns, besides `id`, `created_at` and `updated_at` |
| --- | --- |
| `organizations` | `name`, `website`, `industry`, `notes` |
| `contacts` | `name`, `email`, `phone`, `job_title`, `status`, `organization_id` |
| `deals` | `name`, `organization_id`, `contact_id`, `stage`, `furthest_stage`, `value`, `probability`, `expected_close_date`, `closed_on`, `position` |
| `activities` | `type`, `contact_id`, `deal_id`, `description`, `happened_at`, `follow_up_date`, `done` |
| `stage_changes` | `deal_id`, `from_stage`, `to_stage`, `changed_at` |
| `app_state` | `sample_data_added` |

- Foreign keys are switched on. Deleting an organization or contact clears the links to it; deleting a contact or deal deletes its activities, and a deal's stage changes go with it. A check makes sure each activity has exactly one of `contact_id` and `deal_id`.
- `furthest_stage` is the furthest open stage reached. It feeds the funnel and never moves back.
- `expected_close_date` and `closed_on` are separate so that reopening a deal can bring back the expected date. The API and the screens show a single close date: `closed_on` for a closed deal, `expected_close_date` for an open one.
- `position` is the card's place in its column, counting from 0. A move renumbers the columns it touches.
- Times are stored in UTC and shown in local time. "Today" is the computer's local date.
- Each change to the data, with everything that follows from it, is one transaction. Adding the sample data is one transaction too, so an interrupted first start leaves nothing half done.

### API

JSON, under `/api`. Lists include the linked names and counts their screens need, including the counts for the delete dialog.

| Method and path | Does |
| --- | --- |
| `GET`, `POST` `/organizations`, `/contacts`, `/deals` | Lists all, or adds one |
| `GET`, `PATCH`, `DELETE` `/organizations/{id}`, `/contacts/{id}`, `/deals/{id}` | Reads one with its linked records, edits the fields sent, or deletes it |
| `POST /deals/{id}/move` | Moves a card. Takes `stage` and `before_id`, the card it should sit above, or `null` for the end of the column |
| `GET /contacts/{id}/timeline`, `GET /deals/{id}/timeline` | Activities and stage changes, newest first |
| `POST /activities`, `PATCH`, `DELETE` `/activities/{id}` | Adds, edits, marks done or deletes an activity |
| `GET /dashboard` | Every figure on the dashboard |

A missing record gives 404. A broken rule gives 422, with the field and a plain message. The stage rules live in one place in the backend, used by adding, editing and moving alike. The backend works out the dashboard's figures; the board works out its own totals from its cards, so they change at once.

### Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Installs anything missing, starts the backend and frontend, and prints the address to open. If a port is taken, it stops and says so |
| `npm run seed` | Asks first, then resets to the sample data. `-- --empty` leaves no records, and `-- --yes` skips the question. It works while the app is running; refresh the page to see the result |
| `npm test` | Runs all the tests, on ports and a database of their own |

## How the success criteria are checked

| Criterion in the intent | Checked by |
| --- | --- |
| 1. Starts with one command | Fresh copy of the repo on a computer with Node.js and uv; end-to-end test that every section shows sample data |
| 2. Add, find, sort, edit, delete, keep | End-to-end tests for each table, including a refresh and a restart; backend tests for deleting and resetting |
| 3. Filter and linked records | End-to-end tests |
| 4. Pipeline | Backend tests of every stage rule and of positions; end-to-end tests that drag cards between and within columns |
| 5. Timelines and follow-ups | Backend tests of order and content; end-to-end tests of logging and marking done |
| 6. Dashboard figures | Backend tests against a small set of records with figures worked out by hand; end-to-end test that winning a deal changes them |
| 7. Look and brand | Screenshots of every screen compared with the chosen mockup and the brand skill |
| 8. Used end to end | A full walk through in a real browser, with the console checked for errors |
| Speed and offline | A test database at full size; a run with the internet off |
