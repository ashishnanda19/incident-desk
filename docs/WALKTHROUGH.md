# Incident Desk: code walkthrough

This document explains every important file in plain English, follows one request through the whole system, explains why each design decision was made, and ends with likely interview questions and short model answers. Read it alongside the code.

---

## 1. The big picture

Incident Desk has three parts:

1. **React client** (`client/`): what the user sees. It calls the API with `fetch` and shows the results.
2. **Express API** (`server/`): receives HTTP requests, validates them, applies the business rules and talks to the database.
3. **MongoDB**: stores one document per incident, including its timeline and postmortem.

In development the browser loads the React app from Vite (port 5173). Vite forwards every `/api/...` request to Express (port 5000), so the browser only ever talks to one origin. In production Express serves both the API and the built React files.

---

## 2. Server, file by file

### Startup

| File            | What it does                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/config.js` | Loads `.env` with dotenv and exposes typed settings (`port`, `mongoUri`, `clientOrigin`, `rateLimitPerMinute`) plus `isProduction` / `isTest` flags. It is the only file that reads `process.env`.                                                                                                                                                                                                               |
| `src/app.js`    | `createApp()` builds and returns the Express app **without starting it**. It registers middleware in order: `helmet` (security headers), `cors` (only the client origin may call the API from a browser), `express.json` (parses bodies, 100 KB limit), `morgan` (request logs, off in tests), the rate limiter on `/api`, the API routes, optionally the built client, then `notFound` and `errorHandler` last. |
| `src/server.js` | The real entry point: connects to MongoDB, calls `createApp().listen(port)`, and handles `SIGINT`/`SIGTERM` for a graceful shutdown (stop accepting connections, let current requests finish, close the database connection, exit). A 10 second safety timer forces the exit if something hangs.                                                                                                                 |

**Why split `app.js` from `server.js`?** Tests import `createApp()` and hand it to Supertest, which sends requests directly to the app without opening a network port and without connecting to the real database.

### Routing

| File                           | What it does                                                                                                                                         |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/index.js`          | The `/api` router: `/health`, `/stats` and everything under `/incidents`.                                                                            |
| `src/routes/incidentRoutes.js` | Maps each URL and method to `validate(...)` followed by a controller function. Reading this file gives you the whole incident API in about 30 lines. |

### Validation

| File                                | What it does                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/validators/incidentSchemas.js` | Zod schemas for every request: `idParams`, `listQuery`, `createIncidentBody`, `updateIncidentBody`, `noteBody`, `postmortemBody`. Besides checking, they **normalise**: trim strings, lowercase service and tags, remove duplicate tags, apply defaults, and convert query strings to numbers (`z.coerce.number()`). `optionalQuery` turns `?status=` (empty) into "not provided". |
| `src/middleware/validate.js`        | `validate({ params, query, body })` returns a middleware that runs each schema with `safeParse`. On success, the cleaned data is stored on `req.valid.params`, `req.valid.query` and `req.valid.body`. On failure it calls `next(zodError)`, and the error handler turns that into a 400.                                                                                          |

**Why `req.valid` instead of replacing `req.body` / `req.query`?** In Express 5, `req.query` is a read-only getter, so it cannot be reassigned. Using one consistent place for validated data also makes it obvious in controllers that they only use checked input. Controllers never read `req.body` directly.

### Controllers

| File                                    | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/controllers/incidentController.js` | One function per endpoint. `findIncidentOr404` loads an incident or throws a 404 `AppError`. `buildListFilter` turns query parameters into a MongoDB filter. `listIncidents` runs `find` and `countDocuments` in parallel. `createIncident` adds the `created` timeline entry. `updateIncident` handles status (through the model), severity and assignee (each with a timeline entry) and plain fields. `addNote` and `updatePostmortem` (409 unless resolved) append timeline entries. `deleteIncident` returns 204. |
| `src/controllers/statsController.js`    | Runs four MongoDB aggregations in parallel: count by status, active incidents by severity, average `durationMs` of resolved incidents (MTTR), and incidents created per day since the start of the 7-day window. `countsByKey` fills in zeros for statuses or severities with no incidents, and `fillDays` fills in zeros for days with no incidents.                                                                                                                                                                  |

Controllers are `async` functions with no `try/catch`. **Express 5 automatically passes a rejected promise to the error middleware**, so any thrown error (an `AppError`, a Mongoose error, a bug) ends up in `errorHandler`. In Express 4 you needed an `asyncHandler` wrapper for this. Here it would be dead code, and `tests/integration/errors.test.js` proves the built-in behaviour.

### Model

| File                     | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/models/Incident.js` | The Mongoose schema. Sub-schemas for timeline entries, action items and the postmortem (`_id: false` so they do not get their own ids). Field rules repeat the important limits as a last line of defence. Options: `timestamps` (createdAt / updatedAt), `optimisticConcurrency`, and a `toJSON` transform that renames `_id` to `id` and hides `__v`. Three indexes. Two instance methods: `addTimelineEntry(type, message, author)` and `changeStatus(next, author)`. |

`changeStatus` is the heart of the domain logic. It checks the transition map (throws a 409 `AppError` if illegal), sets the new status, sets `resolvedAt` and `durationMs` when resolving, clears them when reopening, and records the change on the timeline. Keeping this in the model means no controller can change status without following the rules.

### Middleware and helpers

| File                                      | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/middleware/notFound.js`              | Runs when no route matched and creates a 404 `AppError`. It is a plain `app.use` at the end, because Express 5 no longer accepts the old `"*"` path pattern.                                                                                                                                                                                                                                                                                                                |
| `src/middleware/errorHandler.js`          | `toHttpError` converts any error into `{ status, message, details }`: `AppError` keeps its own status, `ZodError` becomes 400 with field details, Mongoose `CastError` and `ValidationError` become 400, `VersionError` becomes 409, malformed JSON becomes 400, a body that is too large becomes 413, and anything else is a 500 whose message is hidden in production. It logs only 5xx errors. Express recognises it as an error handler because it has four parameters. |
| `src/lib/AppError.js`                     | An `Error` subclass carrying `statusCode` and optional `details`, with helpers `badRequest`, `notFound` and `conflict`. Used for errors we throw on purpose.                                                                                                                                                                                                                                                                                                                |
| `src/lib/transitions.js`                  | The transition map and two small functions: `allowedNextStatuses` and `canTransition`.                                                                                                                                                                                                                                                                                                                                                                                      |
| `src/lib/constants.js`                    | Severities, statuses, active statuses, timeline types, sort options and page limits, defined once.                                                                                                                                                                                                                                                                                                                                                                          |
| `src/lib/dates.js`                        | `toDayKey` (YYYY-MM-DD in UTC), `startOfWindow` (midnight UTC of the first day in the window) and `fillDays` (zero-fills the daily counts).                                                                                                                                                                                                                                                                                                                                 |
| `src/lib/escapeRegex.js`                  | Escapes regex special characters, so a search for `c++` or `(v2)` is matched literally instead of being treated as a pattern. This also blocks regular expression injection.                                                                                                                                                                                                                                                                                                |
| `src/seed/seed.js` + `sampleIncidents.js` | Rebuilds 12 realistic incidents relative to "now". It replays each incident's status path, so the timeline, `resolvedAt` and `durationMs` stay consistent. Inserts with `timestamps: false` so historical `createdAt` values are kept. Refuses to run in production.                                                                                                                                                                                                        |

### Server tests

| File                          | What it does                                                                                                                                                                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/helpers/db.js`         | Starts `mongodb-memory-server` (a real `mongod` binary in a temporary folder), connects Mongoose, clears collections between tests and stops everything at the end. It also passes Node's `os` module to the driver (see bug 1 in the README). |
| `tests/helpers/fixtures.js`   | `validIncident()` test data, `createViaApi()` (create through HTTP like a real client) and `insertIncident()` (insert directly when a test needs to control `createdAt`, `status` or `durationMs`).                                            |
| `tests/unit/*.test.js`        | Pure function tests: no database, no HTTP.                                                                                                                                                                                                     |
| `tests/integration/*.test.js` | Each endpoint through Supertest, checking both the HTTP response and, where it matters, what was stored in the database.                                                                                                                       |

---

## 3. Client, file by file

| File                                                                                            | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`, `src/main.jsx`                                                                    | Vite's entry: renders `<App />` inside `StrictMode` and loads the CSS.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `src/App.jsx`                                                                                   | Wraps everything in `AuthorProvider` and `BrowserRouter` and declares the routes. All pages render inside `Layout`.                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/components/Layout.jsx`                                                                     | Header with navigation, the "Your name" input and the "Report incident" button. `<Outlet />` renders the current page.                                                                                                                                                                                                                                                                                                                                                                                         |
| `src/context/AuthorContext.jsx`                                                                 | Holds the current user's name in React context and saves it to `localStorage`. This replaces login for this project.                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/api/client.js`                                                                             | The **only** place that calls `fetch`. `request()` builds the URL, sends JSON, converts network failures into a friendly `ApiError`, returns `null` for 204, and turns any non-2xx response into an `ApiError` with the server's `message`, `status` and `details`. Aborted requests are re-thrown unchanged so they can be ignored. `api` lists one function per endpoint.                                                                                                                                    |
| `src/hooks/useAsync.js`                                                                         | Runs a loader function and returns `{ data, error, loading, reload, setData }`. It cancels the previous request with an `AbortController` when the loader changes or the component unmounts. The stored result remembers which request produced it. If that does not match the current request, `loading` is true. Old data stays on screen meanwhile, so the page does not flash. Pages must wrap the loader in `useCallback` (or define it outside the component) so it only changes when its inputs change. |
| `src/lib/constants.js`                                                                          | Severities, statuses, labels, the transition map (a copy used only to decide which buttons to show), sort options and page size.                                                                                                                                                                                                                                                                                                                                                                               |
| `src/lib/validation.js`                                                                         | Client-side rules that mirror the Zod schemas (`validateFields`), `parseTags`, `fieldErrorsFromApi` (maps server `details` onto form fields) and `errorProps` (ARIA attributes that link an input to its error message).                                                                                                                                                                                                                                                                                       |
| `src/lib/format.js`                                                                             | `formatDuration` (for example "2h 15m"), `formatDateTime`, `formatRelative` ("3 hours ago" via `Intl.RelativeTimeFormat`) and `formatDayLabel` (chart labels, read as UTC to match the server).                                                                                                                                                                                                                                                                                                                |
| `src/pages/DashboardPage.jsx`                                                                   | Loads `/stats` and the 5 newest incidents. Shows stat tiles, active-by-severity bars, a 7-day bar chart (plain CSS heights), status counts and a recent incidents table. Tiles and bars link to pre-filtered lists.                                                                                                                                                                                                                                                                                            |
| `src/pages/IncidentsPage.jsx`                                                                   | Keeps every filter in the URL (`useSearchParams`), so the URL **is** the state. The loader depends on the query string, so changing a filter changes the URL, which changes the loader, which makes `useAsync` fetch again. Any filter change resets to page 1.                                                                                                                                                                                                                                                |
| `src/components/FilterBar.jsx`, `DebouncedInput.jsx`                                            | Filter controls. `DebouncedInput` keeps its own text and only reports a value after 300 ms without typing. It follows outside changes (Clear filters, the back button) using React's "adjust state during render" pattern instead of an effect.                                                                                                                                                                                                                                                                |
| `src/components/IncidentTable.jsx`, `Pagination.jsx`, `Badges.jsx`, `Feedback.jsx`, `Field.jsx` | Reusable presentational pieces: table, pager, severity and status badges, loading / error / empty states, and a labelled form field with an inline error.                                                                                                                                                                                                                                                                                                                                                      |
| `src/pages/NewIncidentPage.jsx`                                                                 | Controlled form. On submit it validates locally (no request if invalid), then posts. On success it navigates to the new incident. On failure it shows the server message and maps field errors next to the inputs. The reporter field starts with the name from the header.                                                                                                                                                                                                                                    |
| `src/pages/IncidentDetailPage.jsx`                                                              | Loads one incident. Every write (`update`, `addNote`, `savePostmortem`) goes through `save()`, which replaces the incident on screen with the server's response, so the UI always shows what the server actually stored. Shows "not found" for 404.                                                                                                                                                                                                                                                            |
| `src/components/StatusActions.jsx`                                                              | One button per allowed next status (Reopen for a resolved incident).                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/components/incident/*`                                                                     | `Timeline` (newest first), `NoteForm`, `TriagePanel` (severity select and assignee input, the changes that create timeline entries), `EditDetailsForm` (title, description, service, tags), `PostmortemEditor` (only editable when resolved, read-only after reopening) and `DeleteIncident` (two-step confirmation).                                                                                                                                                                                          |
| `src/styles/index.css`                                                                          | All styles: design tokens as CSS variables, then base, layout, panels, buttons, badges, forms, table, dashboard, detail page and responsive rules.                                                                                                                                                                                                                                                                                                                                                             |
| `src/tests/*`                                                                                   | Vitest + React Testing Library tests. `fetch` is replaced with `vi.spyOn` where a test needs a server response.                                                                                                                                                                                                                                                                                                                                                                                                |

---

## 4. One request, end to end

**Scenario:** the user clicks **Resolve** on an incident that is currently `investigating`.

1. **Component.** `StatusActions` calls `onChange('resolved')`. `IncidentDetailPage.changeStatus` disables the buttons and calls `update({ status: 'resolved' })`, which adds the author from context.
2. **API client.** `api.updateIncident(id, { status: 'resolved', author: 'ana' })` calls `request()`, which sends `PATCH /api/incidents/<id>` with a JSON body.
3. **Vite proxy** (development only) forwards `/api/...` to `http://localhost:5000`.
4. **Express middleware.** `helmet` adds headers, `cors` checks the origin, `express.json` parses the body (invalid JSON goes to the error handler as a 400), and the rate limiter counts the request.
5. **Route.** `incidentRoutes` matches `PATCH /:id` and runs `validate({ params: idParams, body: updateIncidentBody })`.
6. **Validator.** Zod checks that the id is 24 hex characters and that `status` is a known value, then stores the cleaned values on `req.valid`. If anything is wrong, the error handler returns 400 with field details and the controller never runs.
7. **Controller.** `updateIncident` reads `req.valid`, loads the incident with `findIncidentOr404` (404 if missing), and calls `incident.changeStatus('resolved', 'ana')`.
8. **Model.** `changeStatus` checks `canTransition('investigating', 'resolved')`, which is allowed. It sets `status`, `resolvedAt = now` and `durationMs = resolvedAt - createdAt`, and pushes a timeline entry. An illegal transition would throw a 409 `AppError` here instead.
9. **Database.** `incident.save()` runs schema validation and writes the update with a version check. If another request changed the same incident since we loaded it, Mongoose throws a `VersionError`, and the API returns 409.
10. **Response.** `res.json(incident)` calls the schema's `toJSON`, so the client receives `id` instead of `_id` and no `__v`.
11. **Back in React.** `save()` calls `setData(updated)`. The page re-renders: the badge says Resolved, the only button is Reopen, the duration appears, the new timeline entry is on top, and the postmortem editor becomes editable.

If anything fails, `request()` throws an `ApiError` with the server's message, and the page shows it under the status buttons.

---

## 5. Design decisions and why

### Status transition map

A simple object (`open: ['investigating', 'mitigated', 'resolved'], ...`) is easier to read, test and change than scattered `if` statements. One function (`canTransition`) answers "is this move allowed?", the server enforces it in one place (`Incident.changeStatus`), and the client reuses the same shape to show only valid buttons. Returning **409 Conflict** (not 400) says that the request is well-formed but conflicts with the current state of the resource.

### Storing `durationMs`

MTTR is the average time from creation to resolution. Storing `durationMs` at the moment of resolving makes the stats query a single `$avg: '$durationMs'`. It also keeps a precise value that does not depend on later edits. Reopening clears it, so a reopened incident is not counted until it is resolved again. The alternative, computing `resolvedAt - createdAt` inside every aggregation, works too, but it is more complex to read and repeats the calculation on every dashboard load.

### Optimistic concurrency

Two responders may act on the same incident at the same moment. Without protection, request A and request B both load version 5, A saves, then B saves and silently overwrites A's change. With `optimisticConcurrency: true`, Mongoose includes the version in the update filter and increments it on every save. B's save matches nothing, so Mongoose throws a `VersionError`, and the API answers 409 ("reload and try again"). It is "optimistic" because nothing is locked: conflicts are rare, so we detect them instead of preventing them.

### One error shape

Every error looks like `{ error: { message, details? } }`. The client therefore needs only one parsing function (`request()` in `api/client.js`), forms can map `details[].field` to inputs, and a 500 never leaks a stack trace in production. All the translation lives in `errorHandler.js`, so controllers simply `throw`.

### Embedding the timeline and postmortem

The timeline and postmortem belong to exactly one incident and are always shown with it. Embedding means a single read for the detail page and an atomic save for "change status plus add a timeline entry". The list endpoint excludes these fields with `.select('-timeline -postmortem')` to keep responses small.

### Validating on both sides

Client validation gives instant feedback. Server validation is the real protection, because anyone can call the API with curl. Zod also normalises data (trim, lowercase, de-duplicate), so the database stays clean no matter which client sends the request. Mongoose schema rules are a final safety net.

### Filters in the URL

Putting filters in the query string makes them bookmarkable and shareable, makes the back button work, and lets the dashboard link straight to "all SEV1 incidents". It also removes duplicated state: the URL is the single source of truth.

### Escaped regex search

`q` is used inside a `RegExp`, so `escapeRegex` makes sure user text is matched literally. Without it, a search such as `.*` would match everything, and a malicious pattern could make the database do very expensive work (ReDoS).

### `_id` as the final sort key

When two incidents have the same `createdAt` or severity, MongoDB's order is not guaranteed, so an item could appear on two pages or on none. Adding `_id` as the last sort key makes the order stable.

### No async wrapper

Express 5 handles rejected promises from route handlers. Adding `asyncHandler` would be code that does nothing, and the error tests prove the behaviour.

---

## 6. Likely interview questions

**1. Walk me through what happens when a user creates an incident.**
The form validates locally and then calls `api.createIncident`. Express parses the JSON, `validate` runs `createIncidentBody` (which trims, lowercases the service, de-duplicates tags and applies defaults) and stores the result on `req.valid.body`. `createIncident` builds a Mongoose document, adds the `created` timeline entry and saves it. The API returns 201 with the incident, and the client navigates to `/incidents/<id>`.

**2. How do you stop an incident going from `resolved` straight to `mitigated`?**
`Incident.changeStatus` calls `canTransition(from, to)` from `lib/transitions.js`. `resolved` only allows `investigating`, so it throws a 409 `AppError`. The client also hides that button, but the server check is what actually enforces the rule.

**3. Why 409 and not 400 for an illegal transition?**
400 means the request itself is invalid (for example an unknown status value, which we do reject with 400). 409 means the request is valid but conflicts with the current state of the resource. The same request would succeed if the incident were in another state.

**4. How is MTTR calculated?**
When an incident is resolved we store `durationMs = resolvedAt - createdAt`. The stats endpoint runs an aggregation that matches resolved incidents with a duration and groups them with `$avg: '$durationMs'`. Reopening clears the duration, so the incident drops out of MTTR until it is resolved again.

**5. What is optimistic concurrency and how does it show up for the user?**
Each document has a version number. On save, Mongoose only updates the document if the version is still the one it loaded, and then increments it. If someone saved in between, Mongoose throws a `VersionError`, which the error handler maps to 409 with "changed by someone else, reload and try again". Nothing is locked, so it is cheap when conflicts are rare.

**6. Why does the validate middleware use `req.valid`?**
In Express 5, `req.query` is read-only, so the parsed and coerced values cannot be written back to it. Putting all validated input in `req.valid` also makes it clear that controllers only use checked data.

**7. How do errors from async controllers reach the error handler without try/catch?**
Express 5 detects when a handler returns a rejected promise and calls `next(err)` for us. Our error handler then maps the error to a status and the standard JSON shape. A test with a tiny app that throws from an async route proves this.

**8. How does the 7-day chart handle days with no incidents?**
MongoDB only returns groups that exist. The aggregation groups by `$dateToString` (YYYY-MM-DD in UTC) since the start of the window. `fillDays` then creates one entry per day, oldest first, using 0 when a day is missing. It is unit tested, including a month boundary.

**9. Why is search safe?**
User text goes through `escapeRegex` before it is used in `new RegExp(text, 'i')`, so special characters are matched literally. That prevents unexpected matches and expensive patterns (ReDoS). Zod also limits `q` to 100 characters.

**10. How do your tests use a real database without needing MongoDB installed?**
`mongodb-memory-server` downloads and starts a real `mongod` in a temporary directory for each test file. The tests connect Mongoose to it, clear collections after each test and stop it at the end. So queries, indexes, aggregations and version checks behave exactly as in production, without mocks.

**11. Tell me about a bug you found.**
All integration tests timed out connecting to MongoDB. I logged the handshake inside the driver and saw an empty client metadata document. The MongoDB driver 7 loads `os` with a dynamic `import()`, which Jest's CommonJS sandbox rejects, so the driver fell back to `{}` and the server refused it. I fixed it in the test helper by passing `os` through the driver's `runtimeAdapters` option, so production code stayed untouched. (Another one: an empty author string skipped the destructuring default and caused a 400. That one was fixed with a regression test.)

**12. How does the incidents page decide when to refetch?**
The filters live in the URL. The loader is a `useCallback` that depends on the query string, and `useAsync` reruns whenever the loader changes, cancelling the previous request with an `AbortController`. Typing in search is debounced by 300 ms, so we do not send a request per keystroke.

**13. Why embed the timeline instead of a separate collection?**
It is always read together with the incident and never on its own, and the status change and its timeline entry must be saved together. Embedding gives one read and one atomic write. The trade-off is unbounded growth toward the 16 MB document limit, which is listed as a known limitation.

**14. What would you change to support many teams and real users?**
Add authentication and roles, scope incidents by team (with an index on `teamId`), use cursor-based pagination and a text or Atlas Search index, push live updates with Server-Sent Events, add `If-Match` / ETags for conflicts across sessions, and move rate limiting to a shared store such as Redis.

**15. Why is the app factory separate from the server, and why does that matter for tests?**
`createApp()` only builds the Express app. `server.js` connects to MongoDB and listens. Tests import `createApp()` and give it to Supertest, which calls the app in-process without a port. The tests connect Mongoose to the in-memory database themselves. That makes them fast, isolated and parallel-safe.

---

## 7. Quick reference: where to look

| Question                                 | File                                                       |
| ---------------------------------------- | ---------------------------------------------------------- |
| Which statuses can follow which?         | `server/src/lib/transitions.js`                            |
| What does a valid request look like?     | `server/src/validators/incidentSchemas.js`                 |
| How is an error turned into JSON?        | `server/src/middleware/errorHandler.js`                    |
| Where are resolvedAt and durationMs set? | `Incident.changeStatus` in `server/src/models/Incident.js` |
| How are dashboard numbers computed?      | `server/src/controllers/statsController.js`                |
| Where does the client call the API?      | `client/src/api/client.js`                                 |
| How does a page load data?               | `client/src/hooks/useAsync.js`                             |
