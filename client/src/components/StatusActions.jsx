import { TRANSITIONS } from '../lib/constants';

const ACTION_LABELS = {
  investigating: 'Start investigating',
  mitigated: 'Mark mitigated',
  resolved: 'Resolve',
};

// Shows one button per status the incident is allowed to move to next.
export default function StatusActions({ status, onChange, disabled = false }) {
  const nextStatuses = TRANSITIONS[status] ?? [];

  return (
    <div className="status-actions" role="group" aria-label="Change status">
      {nextStatuses.map((next) => {
        const label = status === 'resolved' ? 'Reopen' : ACTION_LABELS[next];
        return (
          <button
            key={next}
            type="button"
            className={next === 'resolved' ? 'button button-success' : 'button'}
            onClick={() => onChange(next)}
            disabled={disabled}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
