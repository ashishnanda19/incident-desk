const SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];

const STATUSES = ['open', 'investigating', 'mitigated', 'resolved'];

// Statuses that count as "still being worked on".
const ACTIVE_STATUSES = ['open', 'investigating', 'mitigated'];

const TIMELINE_TYPES = ['created', 'status', 'severity', 'assignment', 'note', 'postmortem'];

const SORT_OPTIONS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  // SEV1 sorts before SEV2 alphabetically, so ascending order means most critical first.
  severity: { severity: 1, createdAt: -1 },
  updated: { updatedAt: -1 },
};

const PAGE_LIMIT_MAX = 50;
const PAGE_LIMIT_DEFAULT = 10;

module.exports = {
  SEVERITIES,
  STATUSES,
  ACTIVE_STATUSES,
  TIMELINE_TYPES,
  SORT_OPTIONS,
  PAGE_LIMIT_MAX,
  PAGE_LIMIT_DEFAULT,
};
