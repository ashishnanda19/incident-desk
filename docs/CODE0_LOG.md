# Code0 working log

Scratch notes for real Code0 sessions. Paste prompts, answers and what you verified while you work, then copy the best 3 to 5 into the "AI Development Experience (Code0)" section of the README.

Only record what actually happened.

---

## Template (copy for each session)

```
### YYYY-MM-DD HH:MM: <short task name>

Task:
What I asked Code0 (exact prompt if possible):
What Code0 suggested (summary, key code or explanation):
What I accepted, changed or rejected, and why:
How I verified it (tests run, browser checks, docs read):
Final outcome (commit hash, files changed):
```

---

## Candidate tasks in this repository

Good tasks to do with Code0. Each one is small, easy to verify with the existing tests, and touches a different skill (understanding, testing, debugging, refactoring, new feature).

1. **Understand the transition logic.** Ask Code0 to explain `server/src/lib/transitions.js` and `Incident.changeStatus`, and why an illegal transition returns 409. Verify by running `npx jest tests/unit/transitions.test.js` and trying a transition with curl.
2. **Add tests for the stats endpoint.** Ask Code0 for extra cases in `server/tests/integration/stats.test.js`, for example: a reopened incident must not count towards MTTR, or `activeBySeverity` must ignore resolved incidents of every severity. Verify that the new tests fail when you deliberately break the code and pass when you restore it.
3. **Debug a failing test.** Temporarily break something (for example remove the `_id` tie-breaker in `listIncidents` or change the `fillDays` loop), ask Code0 to find the cause from the failing output, and confirm its explanation.
4. **Refactor the error handler.** Ask Code0 to review `server/src/middleware/errorHandler.js` for readability (for example a lookup table instead of `if` statements). Keep the change only if all 72 server tests still pass and the code is easier to read.
5. **Add CSV export.** New endpoint `GET /api/incidents/export.csv` that reuses `buildListFilter`, plus an "Export CSV" button on the incidents page. Write the integration test first.
6. **Add a new filter**, for example "has postmortem" or "opened in the last N days": Zod schema, `buildListFilter`, `FilterBar`, and tests.
7. **Improve the client data hook.** Ask Code0 to explain `client/src/hooks/useAsync.js` and add a test for it with React Testing Library.

---

## Sessions

Sessions from 13 December 2026. The author ran Code0 (extension 2.3.2) and pasted its answers into Claude Code, which checked them and wrote this record. Questions are summarised by topic, not quoted.

### 1. Status transitions

- **Asked about:** `server/src/lib/transitions.js` and why an illegal change returns 409.
- **Code0 got right:** the transition table, the 400 versus 409 distinction, line references, and that the file's comment was misleading.
- **Wrong or missing:** overstated that the 409 covers two responders acting at once (that is the `VersionError` check); did not mention the client's copy of the table.
- **Verified by:** reading the code; 16 transition tests.
- **Outcome:** comment corrected by Claude Code (`09da397`).

### 2. Incident model

- **Asked about:** `server/src/models/Incident.js`.
- **Code0 got right:** how optimistic concurrency protects the status and postmortem rules, and that it only covers one request.
- **Wrong or missing:** said a stale save would corrupt MTTR (the query only counts resolved incidents); missed that the default list sort had no index.
- **Verified by:** reading `statsController.js` and the indexes; 72 server tests after the change.
- **Outcome:** `createdAt` index added by Claude Code (`5f884f7`).

### 3. `useAsync`

- **Asked about:** `client/src/hooks/useAsync.js`.
- **Code0 got right:** the hook's state, cancellation and stale-data behaviour; noticed the success path had no abort check.
- **Wrong or missing:** concluded that was safe.
- **Verified by:** a Node script showing an aborted request resolving with `null`; two tests that failed before the fix.
- **Outcome:** fixed by Claude Code (`3a0125b`).

### 4. Dashboard statistics

- **Asked about:** `server/src/controllers/statsController.js`.
- **Code0 got right:** the four pipelines, `countsByKey`, `fillDays` and UTC handling.
- **Wrong or missing:** two index claims; missed that the clock was read twice.
- **Verified by:** `explain()` on the local database; a test that failed before the fix.
- **Outcome:** fixed by Claude Code (`73a9b89`).

### 5. `escapeRegex` tests

- **Asked about:** edge cases missing from the tests.
- **Code0 got right:** the suggested tests pass, and the `undefined` quirk is real.
- **Wrong or missing:** the per-character tests do not notice a missing `{`, `}` or `]`.
- **Verified by:** running the tests, then removing one character at a time from the escape list.
- **Outcome:** rejected; the existing exact-string test already covers it.

### 6. `DebouncedInput` tests

- **Asked about:** a Vitest and React Testing Library test using fake timers.
- **Code0 produced:** `client/src/tests/DebouncedInput.test.jsx`, 8 tests.
- **Verified by:** all pass; 7 deliberate breakages of the component were each caught; the `user-event` timeout it describes was reproduced.
- **Outcome:** accepted unchanged.
