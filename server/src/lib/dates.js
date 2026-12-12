const DAY_MS = 24 * 60 * 60 * 1000;

// Formats a date as YYYY-MM-DD in UTC, which matches MongoDB's $dateToString default.
function toDayKey(date) {
  return date.toISOString().slice(0, 10);
}

// Start (00:00 UTC) of the first day in a window of `days` days ending today.
function startOfWindow(days, now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return new Date(start.getTime() - (days - 1) * DAY_MS);
}

/**
 * Turns sparse aggregation results like [{ _id: '2026-12-10', count: 3 }] into one
 * entry per day for the last `days` days, using 0 for days with no incidents.
 */
function fillDays(rows, days, now = new Date()) {
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  const start = startOfWindow(days, now);

  return Array.from({ length: days }, (_, index) => {
    const date = toDayKey(new Date(start.getTime() + index * DAY_MS));
    return { date, count: counts.get(date) || 0 };
  });
}

module.exports = { DAY_MS, toDayKey, startOfWindow, fillDays };
