// These mirror the server rules. The server stays the source of truth and rejects
// anything invalid, so a mismatch shows up as a clear error instead of bad data.
export const SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];

export const SEVERITY_LABELS = {
  SEV1: 'Critical',
  SEV2: 'Major',
  SEV3: 'Minor',
  SEV4: 'Low',
};

export const STATUSES = ['open', 'investigating', 'mitigated', 'resolved'];

export const STATUS_LABELS = {
  open: 'Open',
  investigating: 'Investigating',
  mitigated: 'Mitigated',
  resolved: 'Resolved',
};

export const TRANSITIONS = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['mitigated', 'resolved'],
  mitigated: ['investigating', 'resolved'],
  resolved: ['investigating'],
};

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'severity', label: 'Most severe first' },
  { value: 'updated', label: 'Recently updated' },
];

export const PAGE_SIZE = 10;
