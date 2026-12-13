const Incident = require('../models/Incident');
const { ACTIVE_STATUSES, SEVERITIES, STATUSES } = require('../lib/constants');
const { fillDays, startOfWindow } = require('../lib/dates');

const TREND_DAYS = 7;

// Turns [{ _id: 'open', count: 2 }] into { open: 2, investigating: 0, ... }.
function countsByKey(rows, keys) {
  const counts = Object.fromEntries(keys.map((key) => [key, 0]));
  for (const row of rows) {
    counts[row._id] = row.count;
  }
  return counts;
}

async function getStats(_req, res) {
  // Read the clock once, so the query and the chart cover the same days.
  const now = new Date();
  const since = startOfWindow(TREND_DAYS, now);

  const [statusRows, activeSeverityRows, mttrRows, dailyRows] = await Promise.all([
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { status: { $in: ACTIVE_STATUSES } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { status: 'resolved', durationMs: { $ne: null } } },
      { $group: { _id: null, avgMs: { $avg: '$durationMs' }, count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const byStatus = countsByKey(statusRows, STATUSES);
  const activeBySeverity = countsByKey(activeSeverityRows, SEVERITIES);
  const [mttr] = mttrRows;

  res.json({
    total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
    active: ACTIVE_STATUSES.reduce((sum, status) => sum + byStatus[status], 0),
    byStatus,
    activeBySeverity,
    mttrMs: mttr ? Math.round(mttr.avgMs) : null,
    resolvedCount: mttr ? mttr.count : 0,
    openedLast7Days: fillDays(dailyRows, TREND_DAYS, now),
  });
}

module.exports = { getStats };
