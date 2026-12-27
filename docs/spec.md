# Spec: Accountable

What Accountable does today and how it's built. The stack is in `docs/TECH_STACK.md` and the brand in `.claude/skills/brand/`.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

A business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a sales CRM for one salesperson, running on their own computer, that does the everyday essentials well. It should feel sharp, modern and professional, and be a pleasure to use. The rest of the sales team isn't served yet.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations:** the companies we do business with.
- **Contacts:** the people we deal with, including leads and customers.
- **Deals:** the potential sales.
- **Pipeline:** the deals as cards on a board, one column per stage.

### Principles

- One documented command starts it, on Mac, Linux and Windows.
- It needs no internet connection to use.
- Every change is kept: it's there after a refresh and after a restart.
- It feels instant with up to about 1,000 each of organizations, contacts and deals.
- The brand guidelines take priority over general design guidance.
- Light mode, designed for a laptop or desktop screen.

## Records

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
| | Status | Lead, Qualified or Customer. Starts as Lead. A lead is a contact with this status |
| Deal | Name | Required |
| | Organization | Required for a new deal |
| | Main contact | Optional. The organization's own contacts are listed first |
| | Stage | Required. Starts as New |
| | Value | Required. Whole US dollars, 0 or more, up to 12 digits. The form accepts `$` and commas |
| | Probability of close | Whole percentage, 0 to 100 |
| | Close date | Optional while open. Always set once Won or Lost |
| Activity | Type | Note, Call or Email |
| | Linked to | Exactly one contact or one deal |
| | Description | Required |
| | When | Required. Starts as now, and can't be in the future |
| | Follow-up date | Optional |
| | Done | Only applies with a follow-up date. Removing the date clears it |

An organization can be missing from an existing deal only because it was deleted. Such a deal can still be edited without choosing a new one, but an organization can't be removed from a deal by hand.

## Stages

The order is New, Qualified, Proposal, Negotiation, then Won or Lost. The first four are **open**; Won and Lost are **closed**. A deal can move from any stage to any other.

Each stage has a usual probability of close: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. These are common starting points and aren't based on our own sales.

The same rules apply however the stage changes: dragging a card, editing the deal, or adding a deal at that stage.

- **Probability** becomes the new stage's usual figure, unless another is entered in the same edit. A probability set by hand is kept until the stage changes. A closed deal's probability is fixed at 100% or 0%.
- **Close date**, on moving to Won or Lost, becomes today, unless another is entered in the same edit. It can be corrected later, but not to a future date.
- **Moving between Won and Lost** sets the close date to today again.
- **Reopening** a deal brings back the expected close date it had before it closed.
- **Timeline** gets an entry, such as "Moved from Proposal to Negotiation". Adding a deal, or moving a card within its column, doesn't create one. These entries can't be edited or deleted.
- **Main contact** becomes a customer when the deal is won, or is added as Won. Reopening doesn't change that back, but the status can always be edited.

Dragging a card to Won by mistake can be undone except for the contact: dragging it back restores the stage's usual probability and the expected close date, the contact stays a customer, and both moves stay in the timeline.

A deal is **late** when it's open and its close date is before today.

**Expected revenue** is value times probability, added up over open deals and then rounded to the nearest dollar, with halves going up.

## Deleting

Deleting opens a dialog that names the record and says exactly what will happen, with real numbers. It leaves out anything that doesn't apply, and says "Nothing else is linked to it." when nothing does.

| Delete | What happens | Example wording |
| --- | --- | --- |
| Organization | Contacts and deals stay, with no organization | "3 contacts and 2 deals will be kept, with no organization." |
| Contact | Deals stay, with no main contact. The contact's own activities are deleted | "2 deals will be kept, with no main contact. 4 activities will be deleted, including 1 open follow-up." |
| Deal | Its activities and stage history are deleted | "5 activities and the deal's stage history will be deleted." |
| Activity | Only the activity is deleted | "This activity will be deleted." |

Deleting a record from its own page goes back to that section's table. There is no undo.

## Screens

### Dashboard

Months are calendar months, by close date. The month charts cover this month and the 11 before it, and include months with nothing won. The page has an "Add deal" button.

| Item | Shows |
| --- | --- |
| Four headline figures | Revenue won this month and deals won this month, each with last month's figure; open pipeline value, with the number of deals; expected revenue |
| Revenue won | Line chart with a faint fill, by month. This month is marked and labelled |
| Deals won | Bar chart, by month |
| Open pipeline | A block for each open stage: number of deals, value and expected revenue |
| Sales funnel | Total value of all deals that reached New, Qualified, Proposal, Negotiation and Won, drawn as a funnel with each slice as wide as its value |
| Follow-ups | Every follow-up not marked done: overdue first, then today, then upcoming, earliest first. Each can be marked done, with an Undo |
| Recent activity | The latest 10 activities and stage changes, newest first |

**How the funnel counts.** An open or lost deal counts at each stage up to the furthest open stage it has reached, even if it has since moved back. A won deal counts at every stage. A deal that skipped a stage counts there too. A deal added directly as Lost counts at New only. A deal that is reopened no longer counts at Won. Winning a deal doesn't move up the furthest open stage it reached, so undoing a mistaken drag to Won leaves the funnel as it was.

**Links.** Revenue won and deals won open the Deals table searched for "Won", latest close date first. The table has no month filter, so this lists wins from every month, along with any other deal whose searched text contains "won". Open pipeline, expected revenue, the stage blocks and the funnel's labels open the Pipeline. A follow-up or recent entry opens its deal or contact.

### Organizations, Contacts and Deals

Each section is a table with a button to add a record and 50 rows to a page. Search matches any part of the text listed, ignoring case.

| Table | Columns | Search covers | First sorted by |
| --- | --- | --- | --- |
| Organizations | Name, Website, Industry, Contacts (count), Open deals (count), Open value | Name, website, industry | Name |
| Contacts | Name, Job title, Organization, Email, Phone, Status | All columns | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Name, organization, main contact, stage | Close date, earliest first |

- Every column sorts up and down from its heading. Stage sorts in pipeline order, Status as Lead, Qualified, Customer, and blanks always come last. Deals that tie are in name order.
- Contacts has a filter for All, Lead, Qualified and Customer, each with a count.
- Clicking a row's name opens the record. Organization and contact names link to their records, and a website opens in a new tab. Edit and Delete are on each row.
- Search, sort, filter and page are kept in the address, so the Back button and a refresh return to the same view.
- Late deals show a "Late" badge by the close date.

### Record pages

- **Organization:** its details and notes, its contacts and its deals. Contacts and deals can be added here with the organization filled in.
- **Contact:** their details, organization, deals and timeline. The email address opens the computer's mail program.
- **Deal:** its details, organization, main contact and timeline. The stage can be changed here directly, from a menu that opens on the current stage. It is saved only when another is clicked, or chosen with Enter or Space, so looking through the stages by keyboard saves nothing, and keyboard focus stays on the control afterwards.

Each page has Edit and Delete. A **timeline** lists activities and stage changes, newest first, with a form at the top to log an activity. An activity with a follow-up can be marked done or not done there, and any activity can be edited or deleted. A contact's timeline includes entries from the deals they're currently the main contact for, each labelled with a link to its deal.

### Pipeline

- Six columns, one for each stage. Each card shows the deal's value, name, organization, probability and close date, plus a "Late" badge if it's late. It says "No organization" or "No date" where there is none.
- A strip above the board shows the open deals' total value, expected revenue and number.
- Each column's heading shows its number of deals, total value and expected revenue. Won and Lost show their number of deals and total value only, as nothing is left to expect.
- A card can be dropped at any place in any column and stays there. The board shows every deal, with each column scrolling on its own.
- The keyboard moves cards too: Space picks one up, the arrow keys move it and Space drops it.
- Cards and figures change as soon as a card is dropped. Moves are saved one at a time. If one fails, the card goes back, along with any moved after it, and a message says so.
- Each column has a "+" button that opens the form at that stage, and the page's "Add deal" button opens it at New. A new deal, or one whose stage was changed elsewhere, goes to the top of its column.
- Clicking a card, or pressing Enter on it, opens the deal.

## Behavior

- Adding and editing open in a panel that slides in from the right, so the page stays in view. Problems are shown beside the field, in words that say how to fix them. A problem with something the form doesn't show, such as logging an activity on a deal deleted elsewhere, is shown as a message at the bottom of the screen.
- Closing a panel with unsaved changes asks first, including when leaving with the Back button.
- In the deal form, choosing a stage fills in its probability, and today's date if Won or Lost, so the user can see and change them before saving. Choosing the deal's own stage again brings back what it had.
- Saving, deleting and marking done show a short message at the bottom of the screen.
- Pages have a loading state, an empty state that says what to do next, a "no matches" state for searches, and an error state with "Try again". An unknown address, or a record that no longer exists, shows "Not found".

## Sample data

About 25 organizations in 8 industries, 60 contacts, 70 deals and 180 activities, with made-up names and `example.com` addresses. Dates are set relative to the day it's created, so there is always:

- at least one won deal in each of the last 12 months, and some lost ones
- deals at every stage, with stage history that matches
- open deals closing over the next three months, and 4 or 5 late ones
- follow-ups that are overdue, due today and due in the next two weeks

Sample data is added only when the database is first created. If the user deletes everything, it stays deleted.

## Look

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

A stage keeps the same color everywhere, always with its name. On the dashboard's open pipeline and the board's column headings it's a solid block of the stage's fill. The Negotiation column heading uses Dark Cerulean, because its text is small. In tables, forms and record pages, a stage is a colored dot beside its name in Midnight. Contact statuses are dots too, with Marigold for Lead, Cerulean for Qualified and Sea Green for Customer.

White text on the brand's Cerulean and Raspberry is hard to read when small, so small white text goes on the darkened versions, and the exact brand colors are used for charts, icons and large shapes. Raspberry is kept for late, overdue and delete, so that a stage never looks like a problem.

Charts with a single series use Sea Green for revenue and Cerulean for deals won. Chart values are labelled in Midnight on white, as pale colors don't stand out there.

**Avoid** colored edges on one side of a panel, a line across the top of the page, and gradients, apart from at most a faint one under the line chart.

**Words.** Short labels in plain business English: "Add deal", "Mark done", "No contacts yet". No exclamation marks and no emoji. Money is written as `$48,000` and never shortened without its currency, so `$48K` on a chart axis. Dates are written as `Jan 12, 2027`; timelines and recent activity say "Today, 9:42 AM" or "Yesterday, 4:25 PM" for the last two days.

### Layout

A sidebar on the left holds the Accountable name, the five sections and, at its foot, the tagline "Every customer, in one place". The rest of the screen is the page: a title, its main action at the top right, then its panels.

The Dashboard and Pipeline follow mockup B, Harbor (`docs/mockups/b-harbor.html`, with screenshots in `b-harbor-dashboard.png` and `b-harbor-pipeline.png`). The tables, record pages and forms follow the same style. Differences from the mockup, kept on purpose: board columns show a thin scrollbar so it's clear they scroll, and board headings are smaller below 1440px so they stay clear of the "+" button.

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

## Quality

- **Speed:** with 1,000 each of organizations, contacts and deals, and 5,000 activities, pages show their data within 1 second, and searching, sorting and filtering respond within 200 milliseconds. Dragging stays smooth, with a pause of about 0.15 seconds after a drop.
- **Offline:** fonts, icons and libraries are all served from the computer. Nothing is loaded from the internet.
- **Private:** the app only accepts connections from the computer it runs on, as there's no sign-in. The backend also refuses, with 400, any host name but `127.0.0.1` and `localhost`, so a website that points its own name at this computer can't read or change data.
- **Accessible:** everything works by keyboard with a visible focus outline, text meets a contrast of 4.5 to 1, color is never the only signal, and animation respects the computer's reduced-motion setting.
- **Screens:** designed for 1440 by 900, and usable from 1280 wide. The current Chrome, Edge, Safari and Firefox.
- **Errors:** the browser's console has no errors in normal use.

`docs/STATUS.md` says what hasn't been checked.

## Not in the product

- Sign-in, user accounts, several users, or a record of who did what
- A dark mode, or a layout for phones
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags or custom fields
- Changing the pipeline stages
- Importing or exporting data, so existing records are typed in
- Undoing a delete, selecting several rows at once, or filters other than contact status
- Upgrading an existing database when its structure changes. `npm run seed` doesn't do it either, as it replaces the records but keeps the tables. An upgrade path is needed before a release that changes the structure, so that real records survive

## How it's built

```
Browser: React app  -->  Vite, port 5173  -- /api -->  FastAPI, port 8000  -->  SQLite: data/accountable.db
```

Both servers listen on `127.0.0.1` only. `data/` is created on first start and isn't committed. The environment variables `ACCOUNTABLE_DB`, `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT` change the database file and ports, which is how the tests keep to their own. With `ACCOUNTABLE_TESTING` set, the backend refuses to open the real database.

| Need | Library |
| --- | --- |
| Pages and addresses | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | `@hello-pangea/dnd`, made for boards like this one, with keyboard support built in |
| Styling and controls | Tailwind CSS, Radix dialogs and dropdown menu, shadcn/ui-style buttons and fields, native select boxes |
| Short messages | Sonner |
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
- `expected_close_date` and `closed_on` are separate so that reopening a deal can bring back the expected date. The screens show a single close date: `closed_on` for a closed deal, `expected_close_date` for an open one. The API sends it as `close_date`.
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
| `GET /health` | Says the backend is up |

A missing record gives 404. A broken rule gives 422, with the field and a plain message. A record number that can't exist, however large, is treated like any missing record: 404 in an address, and 422 in a request body. The stage rules live in one place in the backend (`backend/stages.py`), used by adding, editing and moving alike. The backend works out the dashboard's figures; the board works out its own totals from its cards, so they change at once.

### Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Installs anything missing, starts the backend and frontend, and prints the address to open. If a port is taken, it stops and says so |
| `npm run seed` | Says how many records it will delete, asks for "yes", then resets to the sample data. `-- --empty` leaves no records, so a salesperson can start with their own, and `-- --yes` skips the question. It works while the app is running; refresh the page to see the result |
| `npm test` | Installs anything missing, then runs the backend tests, the frontend type check and tests, and the end-to-end tests, on ports and a database of their own. Fails if unit test coverage of the backend or the frontend is under 80% |
| `npm run check` | Checks formatting (Prettier, ruff), lint (ESLint, ruff, with a complexity of at most 15 per function), types (tsc, ty) and secrets (gitleaks), then runs the tests. Fails if anything does |
| `npm run check:quick` | The same without the end-to-end tests |
| `npm run format` | Fixes the formatting |

Node.js and uv have to be installed already, and the first start needs the internet to download libraries. The end-to-end tests also need Google Chrome, and the checks need gitleaks.

### CI

GitHub Actions runs one job, `check`, on every push to any branch (`.github/workflows/ci.yml`). It first looks for secrets in the files and history with gitleaks, so a leak fails the run straight away. Then it runs `npm run check` on Linux, with the runner's Google Chrome. If it fails, the Playwright report is kept with the run for 7 days. It uses no secrets.

### Hooks

| When | What happens |
| --- | --- |
| `git commit` | lefthook formats the staged files, then runs lint, types and gitleaks on the staged changes. A failure stops the commit. No tests. `npm install` sets the hook up |
| A coding agent's turn ends | `npm run check:quick` runs. A failure is sent back to the agent once, then it may stop |
| A coding agent edits a file or runs a command | It's refused if the file is a `.env`, or the command names one |

The last two are for Claude Code (`.claude/settings.json`, `scripts/hooks/`). The `.env` check goes by name, so a command that reaches the file another way, such as with a wildcard, gets past it.
