import { formatDateTime, formatRelative } from '../../lib/format';

const TYPE_LABELS = {
  created: 'Created',
  status: 'Status',
  severity: 'Severity',
  assignment: 'Assignment',
  note: 'Note',
  postmortem: 'Postmortem',
};

export default function Timeline({ entries }) {
  // Newest first, so the latest activity is visible without scrolling.
  const ordered = [...entries].reverse();

  return (
    <ol className="timeline">
      {ordered.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className={`timeline-entry timeline-${entry.type}`}>
          <span className="timeline-marker" aria-hidden="true" />
          <div className="timeline-body">
            <p className="timeline-meta">
              <span className="timeline-type">{TYPE_LABELS[entry.type] ?? entry.type}</span>
              <span>{entry.author}</span>
              <time dateTime={entry.at} title={formatDateTime(entry.at)}>
                {formatRelative(entry.at)}
              </time>
            </p>
            <p className="timeline-message">{entry.message}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
