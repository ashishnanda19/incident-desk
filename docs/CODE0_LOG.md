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

_(add entries below)_
