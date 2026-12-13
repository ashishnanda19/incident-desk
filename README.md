# Incident Desk

A lightweight incident tracker for small engineering and DevOps teams, built with the MERN stack (MongoDB, Express, React, Node.js).

Small teams often handle production incidents in chat threads. The timeline gets buried, nobody is sure who owns the problem, and the lessons learned are never written down. Incident Desk gives each incident one place to live. The team logs it, moves it through a clear status workflow, assigns an owner, records every change on a timeline, writes a postmortem once it is resolved, and sees simple reliability metrics such as mean time to resolve (MTTR).

> Built as a hiring assessment for the Software Developer Intern role at Frigga Cloud Labs.

**Demo link:** to be added by the author (for example a hosted URL or a short screen recording).

---

## Contents

1. [Features](#features)
2. [Technologies](#technologies)
3. [Architecture](#architecture)
4. [Setup and installation](#setup-and-installation)
5. [Running the application](#running-the-application)
6. [Screenshots](#screenshots)
7. [AI Development Experience (Code0)](#ai-development-experience-code0)
8. [API reference](#api-reference)
9. [Data model](#data-model)
10. [Status workflow](#status-workflow)
11. [Testing and debugging](#testing-and-debugging)
12. [Known limitations](#known-limitations)
13. [Future improvements](#future-improvements)

---

## Features

### User workflows

| Workflow               | What the user can do                                                                                                                                                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Report an incident** | Enter title, description, service, severity (SEV1 to SEV4), reporter, assignee and tags. Inline validation catches mistakes before anything is sent.                                                                                          |
| **Browse incidents**   | Filter by status, severity, service and assignee. Search title, description and service (debounced). Sort by newest, oldest, severity or last updated. Paginate. Filters are kept in the URL, so a filtered view can be bookmarked or shared. |
| **Work an incident**   | See a summary and the full timeline. Move the status only along allowed transitions. Change severity and assignee. Add notes. Edit title, description, service and tags.                                                                      |
| **Write a postmortem** | Once an incident is resolved, record root cause, impact, resolution and action items with done / not done.                                                                                                                                    |
| **Dashboard**          | Active incidents, active SEV1 count, MTTR, active incidents by severity, counts by status, incidents opened per day for the last 7 days, and the most recent incidents.                                                                       |
| **Delete**             | Remove an incident after a confirmation step.                                                                                                                                                                                                 |

### Domain rules (enforced by the API)

- Severity: `SEV1` (most critical), `SEV2`, `SEV3`, `SEV4`.
- Status: `open`, `investigating`, `mitigated`, `resolved`. Only the [allowed transitions](#status-workflow) are accepted. Anything else returns **409 Conflict**.
- Resolving sets `resolvedAt` and `durationMs` (resolvedAt minus createdAt). Reopening clears both.
- Every change (created, status, severity, assignment, note, postmortem) appends a timeline entry with type, message, author and timestamp.
- A postmortem can only be saved while the incident is resolved (otherwise **409**).
- Service names are trimmed and lowercased. Tags are trimmed, lowercased and de-duplicated.

### Quality and robustness

- Validation on both sides: Zod schemas on the server, matching rules in the React forms.
- One consistent error shape for every failure: `{ "error": { "message": "...", "details": [...] } }`.
- Optimistic concurrency: two simultaneous edits to the same incident cannot silently overwrite each other (409).
- Security middleware: Helmet headers, CORS restricted to the client origin, rate limiting on `/api`, and a 100 KB JSON body limit.
- Loading, empty and error states on every page, with "Try again" for failed requests.
- Responsive layout that works on phones.
- No login. The user types their name once in the header, and it becomes the author of their timeline entries. See [Known limitations](#known-limitations).

---

## Technologies

| Layer        | Technology                                                     | Why                                                                                                                                   |
| ------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Database     | **MongoDB** with **Mongoose 9**                                | An incident and its timeline and postmortem are naturally one document. Mongoose adds schemas, validation and optimistic concurrency. |
| API          | **Node.js 20+**, **Express 5**                                 | Small and well known. Express 5 forwards errors from async handlers to the error middleware automatically.                            |
| Validation   | **Zod 4**                                                      | Declarative request schemas that also normalise input (trim, lowercase, defaults).                                                    |
| Security     | **helmet**, **cors**, **express-rate-limit**                   | Sensible HTTP headers, origin restriction and basic abuse protection.                                                                 |
| Logging      | **morgan**                                                     | Request logs in development and production.                                                                                           |
| Front end    | **React 19**, **React Router 7**, **Vite 8**                   | Component-based UI, client-side routing, fast dev server with an API proxy.                                                           |
| Styling      | Plain **CSS** with custom properties                           | No UI library to learn or explain. Charts are plain CSS bars.                                                                         |
| Server tests | **Jest**, **Supertest**, **mongodb-memory-server**             | Integration tests run against a real MongoDB engine started in memory, not mocks.                                                     |
| Client tests | **Vitest**, **React Testing Library**, **user-event**          | Tests components the way a user interacts with them.                                                                                  |
| Code quality | **ESLint**, **Prettier**, **EditorConfig**, **GitHub Actions** | Consistent style, plus lint, tests and build on every push.                                                                           |
| AI assistant | **Code0** (VS Code extension by Frigga)                        | See [AI Development Experience](#ai-development-experience-code0).                                                                    |

---

## Architecture

### Overview

```mermaid
flowchart LR
    subgraph Browser
        UI["React app<br/>(pages, components)"]
        API_CLIENT["api/client.js<br/>fetch + error parsing"]
        UI --> API_CLIENT
    end

    subgraph Server["Node.js / Express 5"]
        MW["helmet, cors, json,<br/>morgan, rate limit"]
        ROUTES["routes/"]
        VALIDATE["validate middleware<br/>(Zod schemas)"]
        CTRL["controllers/"]
        MODEL["models/Incident<br/>(Mongoose)"]
        ERR["errorHandler<br/>(one error shape)"]
        MW --> ROUTES --> VALIDATE --> CTRL --> MODEL
        VALIDATE -. ZodError .-> ERR
        CTRL -. thrown errors .-> ERR
    end

    DB[("MongoDB<br/>incidents collection")]

    API_CLIENT -- "JSON over HTTP /api/*<br/>(Vite proxy in dev)" --> MW
    MODEL --> DB
```

In development, Vite serves the React app on port 5173 and proxies `/api` to Express on port 5000. In production, Express serves the built React app from `client/dist` and the API from the same origin.

### Request flow (example: resolving an incident)

```mermaid
sequenceDiagram
    participant U as User
    participant R as React (IncidentDetailPage)
    participant E as Express route
    participant V as validate (Zod)
    participant C as incidentController.updateIncident
    participant M as Incident model
    participant DB as MongoDB

    U->>R: clicks "Resolve"
    R->>E: PATCH /api/incidents/:id { status: "resolved", author }
    E->>V: check params.id and body
    V-->>E: parsed values on req.valid (or 400)
    E->>C: updateIncident(req, res)
    C->>M: findById(id) (or 404)
    C->>M: incident.changeStatus("resolved", author)
    Note over M: checks transition map (or 409)<br/>sets resolvedAt, durationMs<br/>appends timeline entry
    C->>DB: incident.save() (version check, or 409)
    C-->>R: 200 updated incident JSON
    R-->>U: re-renders badge, buttons, timeline
```

### Folder structure

```
incident-desk/
├── package.json              # root scripts: dev, test, lint, build, seed
├── .github/workflows/ci.yml  # lint, test and build on every push
├── server/
│   ├── src/
│   │   ├── server.js         # connects to MongoDB, starts HTTP server, graceful shutdown
│   │   ├── app.js            # builds the Express app (no listen), used by tests too
│   │   ├── config.js         # reads environment variables
│   │   ├── routes/           # URL -> validation -> controller wiring
│   │   ├── validators/       # Zod request schemas
│   │   ├── controllers/      # request handlers (incidents, stats)
│   │   ├── models/           # Mongoose Incident schema and domain methods
│   │   ├── middleware/       # validate, notFound, errorHandler
│   │   ├── lib/              # AppError, transitions, constants, dates, escapeRegex
│   │   └── seed/             # sample data loader
│   └── tests/
│       ├── unit/             # pure functions
│       ├── integration/      # HTTP + real in-memory MongoDB
│       └── helpers/          # DB lifecycle and fixtures
├── client/
│   ├── src/
│   │   ├── main.jsx, App.jsx # entry point and routes
│   │   ├── api/client.js     # all HTTP calls and error parsing
│   │   ├── pages/            # Dashboard, Incidents, NewIncident, IncidentDetail, NotFound
│   │   ├── components/       # shared UI, plus components/incident/ for the detail page
│   │   ├── hooks/useAsync.js # loading / error / data for a request
│   │   ├── context/          # current user's name (no auth)
│   │   ├── lib/              # constants, formatting, validation
│   │   ├── styles/index.css  # all styles
│   │   └── tests/            # Vitest + React Testing Library
│   └── vite.config.js        # dev proxy and test config
├── docs/
│   ├── WALKTHROUGH.md        # file-by-file explanation and interview Q&A
│   ├── API_EXAMPLES.md       # curl commands for every endpoint
│   └── CODE0_LOG.md          # working notes on Code0 usage
└── screenshots/
```

A detailed, file-by-file explanation is in [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md).

---

## Setup and installation

### Prerequisites

- **Node.js 20 or newer** (developed on Node 22) and npm
- **MongoDB**: either a local MongoDB 6+ server or a free MongoDB Atlas cluster
- Git

The tests do **not** need a running MongoDB. They start an in-memory MongoDB automatically. The first test run downloads a MongoDB binary (about 100 MB).

### Install

```bash
git clone <repository-url> incident-desk
cd incident-desk
npm run install:all        # installs root, server and client dependencies
cp server/.env.example server/.env
cp client/.env.example client/.env   # optional, the defaults work
```

Edit `server/.env` if your MongoDB is not on `localhost:27017`.

### Environment variables

**Server** (`server/.env`)

| Variable                | Default                                   | Description                                                                                                     |
| ----------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`              | `development`                             | `development`, `test` or `production`. In production, error messages are hidden and the built client is served. |
| `PORT`                  | `5000`                                    | Port of the Express server.                                                                                     |
| `MONGODB_URI`           | `mongodb://127.0.0.1:27017/incident-desk` | MongoDB connection string. For Atlas use the `mongodb+srv://...` string from the Atlas UI.                      |
| `CLIENT_ORIGIN`         | `http://localhost:5173`                   | Origin allowed by CORS (the Vite dev server).                                                                   |
| `RATE_LIMIT_PER_MINUTE` | `300`                                     | Maximum API requests per minute per IP.                                                                         |

**Client** (`client/.env`, optional)

| Variable            | Default | Description                                                                                             |
| ------------------- | ------- | ------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | `/api`  | Base URL of the API. Keep the default for the dev proxy and for the production build served by Express. |

No secrets are committed. Only `.env.example` files are in the repository.

---

## Running the application

### Development

```bash
npm run seed   # optional: loads 12 realistic sample incidents (deletes existing incidents)
npm run dev    # starts the API on :5000 and the React app on :5173
```

Open http://localhost:5173. Type your name in the header (it is used as the author of your changes), then explore the dashboard or report an incident.

You can also run the two parts separately:

```bash
npm run dev --prefix server   # API with auto-restart (node --watch)
npm run dev --prefix client   # Vite dev server with hot reload
```

### Production build

```bash
npm run build   # builds the React app into client/dist
npm start       # starts Express with NODE_ENV=production, serving the API and client/dist
```

Open http://localhost:5000.

### Tests, lint and formatting

```bash
npm test               # server (Jest) and client (Vitest) tests
npm run lint           # ESLint for server and client
npm run format:check   # Prettier check (npm run format to fix)

npm run test:coverage --prefix server   # server coverage report
```

---

## Screenshots

| Dashboard                               | Incident list                                    |
| --------------------------------------- | ------------------------------------------------ |
| ![Dashboard](screenshots/dashboard.png) | ![Incident list](screenshots/incidents-list.png) |

| Incident detail with timeline and postmortem        | Report form with inline validation                                  |
| --------------------------------------------------- | ------------------------------------------------------------------- |
| ![Incident detail](screenshots/incident-detail.png) | ![New incident validation](screenshots/new-incident-validation.png) |

Mobile layout: [screenshots/mobile-dashboard.png](screenshots/mobile-dashboard.png)

**Demo:** to be added by the author (hosted link or short screen recording).

---

## AI Development Experience (Code0)

### How Code0 fits into my workflow

The application was first built with Claude Code. I then used Code0 to understand and review it: I asked about one file at a time, and had Claude Code check each answer against the source, the tests and, where useful, a small experiment. Code0 wrote one test file. Every change to application code listed below was made by Claude Code at my request, not by Code0. The full record, including what Code0 got wrong, is in [docs/CODE0_LOG.md](docs/CODE0_LOG.md).

### Development activities with Code0

#### Activity 1: the data-fetching hook

- **Task:** Understand `client/src/hooks/useAsync.js`.
- **What I asked Code0:** To explain the hook, why it uses an `AbortController` and why old data stays on screen.
- **How it helped:** The explanation was accurate, and it pointed out that the success handler did not check for an aborted request. It concluded this was safe.
- **What I independently verified:** With Claude Code: the conclusion was wrong. A request aborted while its body was downloading resolved with `null`, reproduced with a small Node script.
- **Final outcome:** Fixed by Claude Code with two regression tests (`3a0125b`).

#### Activity 2: dashboard statistics

- **Task:** Understand `server/src/controllers/statsController.js`.
- **What I asked Code0:** To explain each aggregation pipeline and `fillDays`.
- **How it helped:** Clear, correct explanation of the four pipelines and the zero-filling.
- **What I independently verified:** With Claude Code: `explain()` showed two of its index claims were wrong. It also did not notice that the controller read the clock twice, which could misalign the 7-day window at midnight UTC.
- **Final outcome:** Fixed by Claude Code with a regression test (`73a9b89`).

#### Activity 3: the Mongoose model

- **Task:** Understand `server/src/models/Incident.js`.
- **What I asked Code0:** To explain optimistic concurrency, the `toJSON` transform and the indexes.
- **How it helped:** Showed how a stale save could bypass the status rules, and that the version check only covers a single request.
- **What I independently verified:** With Claude Code: its claim that this would corrupt MTTR was wrong, because the stats query only counts resolved incidents. It missed that the default list sort had no index.
- **Final outcome:** `createdAt` index added by Claude Code (`5f884f7`).

#### Activity 4: tests for the debounced input

- **Task:** Test `client/src/components/DebouncedInput.jsx`, which had no tests of its own.
- **What I asked Code0:** For a Vitest and React Testing Library test using fake timers.
- **How it helped:** It wrote 8 tests in `client/src/tests/DebouncedInput.test.jsx`.
- **What I independently verified:** With Claude Code: all 8 pass, each of 7 deliberate breakages of the component made at least one fail, and the file's note that `user-event` hangs under fake timers was reproduced.
- **Final outcome:** Committed as Code0 wrote it.

#### Activity 5: suggested tests that were rejected

- **Task:** Find gaps in the `escapeRegex` tests.
- **What I asked Code0:** For edge cases not yet covered.
- **How it helped:** Suggested a detailed set of cases.
- **What I independently verified:** With Claude Code: all passed, but the per-character tests did not notice a missing `{`, `}` or `]`, and the existing exact-string test already covered that.
- **Final outcome:** Not added.

---

## API reference

Base URL: `/api`. All requests and responses are JSON. Copy-paste curl examples for every endpoint are in [docs/API_EXAMPLES.md](docs/API_EXAMPLES.md).

| Method | Path                        | Description                                                | Success | Errors        |
| ------ | --------------------------- | ---------------------------------------------------------- | ------- | ------------- |
| GET    | `/health`                   | Service and database status                                | 200     |               |
| GET    | `/incidents`                | List incidents (filters, search, sort, pagination)         | 200     | 400           |
| POST   | `/incidents`                | Create an incident (adds a `created` timeline entry)       | 201     | 400           |
| GET    | `/incidents/:id`            | Get one incident including timeline and postmortem         | 200     | 400, 404      |
| PATCH  | `/incidents/:id`            | Update fields and/or status                                | 200     | 400, 404, 409 |
| POST   | `/incidents/:id/notes`      | Add a note to the timeline                                 | 201     | 400, 404      |
| PUT    | `/incidents/:id/postmortem` | Create or replace the postmortem (resolved incidents only) | 200     | 400, 404, 409 |
| DELETE | `/incidents/:id`            | Delete an incident                                         | 204     | 400, 404      |
| GET    | `/stats`                    | Dashboard metrics (MongoDB aggregation)                    | 200     |               |

### `GET /incidents` query parameters

| Parameter  | Values                                                                                           | Default  |
| ---------- | ------------------------------------------------------------------------------------------------ | -------- |
| `page`     | integer ≥ 1                                                                                      | `1`      |
| `limit`    | integer 1 to 50                                                                                  | `10`     |
| `status`   | `open`, `investigating`, `mitigated`, `resolved`                                                 | all      |
| `severity` | `SEV1` to `SEV4`                                                                                 | all      |
| `service`  | exact service name (case-insensitive, it is stored lowercase)                                    | all      |
| `assignee` | exact assignee name, case-insensitive                                                            | all      |
| `q`        | text searched in title, description and service, case-insensitive. Regex characters are escaped. | none     |
| `sort`     | `newest`, `oldest`, `severity` (SEV1 first), `updated`                                           | `newest` |

Empty values (for example `status=`) are treated as "not provided". The response is `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`. List items leave out `timeline` and `postmortem` to keep the payload small.

### Request bodies

- **POST `/incidents`**: `title` (3 to 120, required), `service` (1 to 60, required), `severity` (required), `reporter` (1 to 60, required), `description` (max 2000), `assignee` (max 60), `tags` (max 10, each max 30). Unknown fields such as `status` or `durationMs` are ignored.
- **PATCH `/incidents/:id`**: any of `title`, `description`, `service`, `severity`, `assignee`, `tags`, `status`, plus optional `author` for the timeline. At least one field other than `author` is required.
- **POST `/incidents/:id/notes`**: `message` (1 to 1000, required), `author` (optional, defaults to `anonymous`).
- **PUT `/incidents/:id/postmortem`**: `rootCause`, `impact`, `resolution` (each max 2000), `actionItems` (max 20, each `{ text: 1 to 200, done: boolean }`), `author`.

### Error format

Every error uses the same shape:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "title", "message": "Title must be at least 3 characters" }]
  }
}
```

| Situation                                                                                           | Status |
| --------------------------------------------------------------------------------------------------- | ------ |
| Zod validation failure, malformed JSON, invalid ObjectId, Mongoose `CastError` or `ValidationError` | 400    |
| Incident or route not found                                                                         | 404    |
| Illegal status transition, postmortem on an unresolved incident, concurrent edit (`VersionError`)   | 409    |
| Body larger than 100 KB                                                                             | 413    |
| Rate limit exceeded                                                                                 | 429    |
| Anything unexpected (message hidden in production)                                                  | 500    |

---

## Data model

One `incidents` collection. The timeline and postmortem are embedded, because they are always read together with their incident and never on their own.

```js
Incident {
  id: ObjectId                 // exposed as "id"; _id and __v are hidden in JSON
  title: String                // required, 3 to 120
  description: String          // max 2000
  service: String              // required, lowercase, max 60
  severity: 'SEV1' | 'SEV2' | 'SEV3' | 'SEV4'
  status: 'open' | 'investigating' | 'mitigated' | 'resolved'   // default 'open'
  assignee: String             // '' means unassigned
  reporter: String             // required
  tags: [String]
  timeline: [{ type, message, author, at }]
     // type: created | status | severity | assignment | note | postmortem
  postmortem: {
    rootCause, impact, resolution: String,
    actionItems: [{ text: String, done: Boolean }],
    updatedAt: Date
  } | null
  resolvedAt: Date | null
  durationMs: Number | null    // resolvedAt - createdAt, stored for MTTR
  createdAt, updatedAt: Date   // Mongoose timestamps
}
```

**Indexes:** `{ createdAt: -1 }`, `{ status: 1, createdAt: -1 }`, `{ severity: 1, createdAt: -1 }` and `{ service: 1 }`. These support the unfiltered newest-first list and the most common list filters.

**Optimistic concurrency** (`optimisticConcurrency: true`): every save checks the document version. If someone else saved the incident between our read and our write, Mongoose throws a `VersionError`, which the API returns as 409.

---

## Status workflow

```mermaid
stateDiagram-v2
    [*] --> open
    open --> investigating
    open --> mitigated
    open --> resolved
    investigating --> mitigated
    investigating --> resolved
    mitigated --> investigating
    mitigated --> resolved
    resolved --> investigating: reopen
```

The map lives in [server/src/lib/transitions.js](server/src/lib/transitions.js). The client keeps a copy only to decide which buttons to show. The server is the source of truth, and any other transition returns 409.

---

## Testing and debugging

### Automated tests

| Suite              | Tool                                     | Tests | What it covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ---------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server unit        | Jest                                     | 25    | Transition map, `fillDays` (7-day zero fill, month boundaries), `escapeRegex`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Server integration | Jest + Supertest + mongodb-memory-server | 48    | Every endpoint against a real MongoDB engine: create (valid, invalid, normalisation, ignored fields), list (each filter, search, regex escaping, sorting, pagination, invalid query), get (found, 404, bad id), patch (allowed and illegal transitions, resolvedAt and durationMs, reopen, severity and assignment timeline entries), notes, postmortem (409 unless resolved, create and update), delete, stats (counts, MTTR, 7-day buckets), error shape, malformed JSON, 404 route, 500 hiding in production, CastError, ValidationError, VersionError (409) |
| Client             | Vitest + React Testing Library           | 50    | Form validation rules, report form (inline errors, server errors mapped to fields, network error, normalised payload), status and severity badges, allowed-transition buttons, postmortem editor (hidden until resolved, read-only after reopen, saving), API client (query string, error parsing, 204, abort), debounced input, cancelled requests                                                                                                                                                                                                             |

**Total: 123 automated tests.** Run them with `npm test`.

### End-to-end check

The full workflow was exercised in a real browser (headless Chrome driven by a Playwright script, kept outside the repository). It covered the dashboard, pagination, filters and the URL, debounced search, empty state, clearing filters, client-side validation, creating an incident, each status transition, severity and assignee changes, notes, editing details, resolving, writing a postmortem, confirming the data through the API, reopening, deleting with confirmation, not-found pages, and the mobile layout. The production build served by Express was checked the same way.

### Notable bugs found and fixed

1. **Every integration test timed out connecting to MongoDB.** The real error, hidden by Mongoose's buffering timeout, was "Missing required sub-document 'driver' in the client metadata document". The MongoDB Node driver 7 loads Node's `os` module with a dynamic `import()`, and Jest's CommonJS sandbox rejects dynamic imports. The driver silently fell back to an empty handshake, and the server refused it. I found this by logging the handshake document inside the driver. **Fix:** the test helper passes Node's `os` module to the driver through its `runtimeAdapters` option ([server/tests/helpers/db.js](server/tests/helpers/db.js)). Production code is unchanged.
2. **Notes, status changes and postmortems failed with 400 when the "Your name" box was empty.** The client sends `author: ""`. A destructuring default (`author = 'anonymous'`) only applies to `undefined`, so the empty string reached the timeline entry, where Mongoose's `required` validator rejected it. **Fix:** an explicit `author || 'anonymous'` fallback, plus a regression test that failed before the fix and passes after it.
3. **Severity dropdown misaligned on the report form.** It showed up in an end-to-end screenshot: when the Service field displayed an error, the Severity select next to it stretched downwards. `.field` is a CSS grid, and `align-content: stretch` spread the extra row height. **Fix:** `align-content: start`.
4. **Stale incident when navigating between two incident pages.** The previous incident stayed visible while the next one loaded. **Fix:** the detail page shows the loading state until the loaded incident's id matches the URL.
5. **Flaky end-to-end assertions.** The list keeps the previous results visible (dimmed) while new results load. The first browser script read those old rows and reported wrong counts. This is intended behaviour, so the script was changed to wait for the final state instead of the first rows it saw.

### Manual API validation

[docs/API_EXAMPLES.md](docs/API_EXAMPLES.md) contains curl commands for every endpoint and every error case, with the expected status codes.

---

## Known limitations

- **No authentication or authorization.** The app assumes a single trusted team. The author name is self-declared and anyone with access can edit or delete any incident.
- **No real-time updates.** Changes made by other people appear after a reload.
- **Concurrency protection is per request.** The version check protects the read-modify-write inside one request. Two browser tabs editing different fields will both succeed, with the last write winning for any shared field. There is no `If-Match` / ETag check from the client.
- **Daily buckets are in UTC.** "Opened in the last 7 days" groups by UTC day, so for users far from UTC an incident near midnight can land on the neighbouring day.
- **Regex search instead of a text index.** Case-insensitive substring search is simple and supports partial words, but it cannot use an index and scans the collection. That is fine for a team's incident volume but not for millions of documents.
- **Offset pagination.** `skip` gets slower on very deep pages. Cursor-based pagination would scale better.
- **Embedded timeline.** The timeline grows inside the incident document. MongoDB's 16 MB document limit is far away for normal use, but very long incidents would eventually need a separate collection.
- **No file attachments** (logs, screenshots) on incidents.
- **Transition map duplicated on the client** to decide which buttons to show. The server remains the source of truth.
- **The rate limiter uses in-memory storage**, so limits are per server process.
- A reopened incident keeps its existing postmortem, shown read-only until it is resolved again.

## Future improvements

- Authentication (for example SSO or JWT) with roles such as responder and viewer
- Live updates with Server-Sent Events or WebSockets
- MongoDB Atlas Search or a text index for ranked full-text search
- CSV export of filtered incidents
- Slack or PagerDuty integration to open incidents from alerts
- `If-Match` / ETag support for conflict detection across browser sessions
- Timezone-aware dashboard statistics
- Attachments stored in object storage
- Playwright end-to-end tests inside the repository and in CI
- Docker Compose for one-command local setup
