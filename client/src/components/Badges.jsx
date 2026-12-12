import { SEVERITY_LABELS, STATUS_LABELS } from '../lib/constants';

export function SeverityBadge({ severity }) {
  return (
    <span
      className={`badge badge-${severity.toLowerCase()}`}
      title={`${severity}: ${SEVERITY_LABELS[severity]}`}
    >
      {severity}
    </span>
  );
}

export function StatusBadge({ status }) {
  return (
    <span className={`badge status status-${status}`}>
      <span className="status-dot" aria-hidden="true" />
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
