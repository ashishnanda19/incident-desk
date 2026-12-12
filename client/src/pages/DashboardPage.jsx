import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import IncidentTable from '../components/IncidentTable';
import { StatusBadge } from '../components/Badges';
import { EmptyState, ErrorBanner, Loading } from '../components/Feedback';
import { SEVERITIES, SEVERITY_LABELS, STATUSES } from '../lib/constants';
import { formatDayLabel, formatDuration } from '../lib/format';

// Defined outside the component so they keep the same identity, which useAsync relies on.
const loadStats = (signal) => api.getStats(signal);
const loadRecent = (signal) => api.listIncidents({ limit: 5, sort: 'newest' }, signal);

function StatTile({ label, value, hint, to, tone }) {
  const content = (
    <>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {hint && <span className="stat-hint">{hint}</span>}
    </>
  );
  const className = tone ? `stat-tile stat-${tone}` : 'stat-tile';
  return to ? (
    <Link to={to} className={className}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

function SeverityBars({ counts }) {
  const max = Math.max(1, ...Object.values(counts));
  return (
    <ul className="severity-bars">
      {SEVERITIES.map((severity) => (
        <li key={severity}>
          <Link to={`/incidents?severity=${severity}`} className="severity-bar-label">
            {severity} <span className="muted">{SEVERITY_LABELS[severity]}</span>
          </Link>
          <span className="bar-track" aria-hidden="true">
            <span
              className={`bar-fill bar-${severity.toLowerCase()}`}
              style={{ width: `${(counts[severity] / max) * 100}%` }}
            />
          </span>
          <span className="bar-count">{counts[severity]}</span>
        </li>
      ))}
    </ul>
  );
}

function DailyChart({ days }) {
  const max = Math.max(1, ...days.map((day) => day.count));
  return (
    <div
      className="day-chart"
      role="img"
      aria-label={days.map((d) => `${d.date}: ${d.count}`).join(', ')}
    >
      {days.map((day) => (
        <div key={day.date} className="day-column">
          <span className="day-count">{day.count}</span>
          <span className="day-bar-track">
            <span className="day-bar" style={{ height: `${(day.count / max) * 100}%` }} />
          </span>
          <span className="day-label">{formatDayLabel(day.date)}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const stats = useAsync(loadStats);
  const recent = useAsync(loadRecent);

  if (stats.error) return <ErrorBanner error={stats.error} onRetry={stats.reload} />;
  if (!stats.data) return <Loading label="Loading dashboard..." />;

  const { active, total, byStatus, activeBySeverity, mttrMs, resolvedCount, openedLast7Days } =
    stats.data;
  const openedThisWeek = openedLast7Days.reduce((sum, day) => sum + day.count, 0);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Reliability at a glance</p>
        </div>
      </div>

      <section className="stat-grid" aria-label="Key metrics">
        <StatTile
          label="Active incidents"
          value={active}
          hint="Open, investigating or mitigated"
          to="/incidents"
          tone={active > 0 ? 'alert' : undefined}
        />
        <StatTile
          label="Active SEV1"
          value={activeBySeverity.SEV1}
          hint="Critical and still open"
          to="/incidents?severity=SEV1"
          tone={activeBySeverity.SEV1 > 0 ? 'critical' : undefined}
        />
        <StatTile
          label="Mean time to resolve"
          value={formatDuration(mttrMs)}
          hint={`Across ${resolvedCount} resolved`}
        />
        <StatTile
          label="Opened in 7 days"
          value={openedThisWeek}
          hint={`${total} incidents in total`}
        />
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <h2 className="panel-title">Active by severity</h2>
          <SeverityBars counts={activeBySeverity} />
        </section>

        <section className="panel">
          <h2 className="panel-title">Opened in the last 7 days</h2>
          <DailyChart days={openedLast7Days} />
        </section>

        <section className="panel">
          <h2 className="panel-title">By status</h2>
          <ul className="status-counts">
            {STATUSES.map((status) => (
              <li key={status}>
                <Link to={`/incidents?status=${status}`}>
                  <StatusBadge status={status} />
                </Link>
                <span className="bar-count">{byStatus[status]}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Recent incidents</h2>
          <Link to="/incidents">View all</Link>
        </div>
        <ErrorBanner error={recent.error} onRetry={recent.reload} />
        {recent.loading && !recent.data && <Loading />}
        {recent.data?.data.length === 0 && (
          <EmptyState title="No incidents yet">
            <Link to="/incidents/new" className="button button-primary">
              Report the first incident
            </Link>
          </EmptyState>
        )}
        {recent.data?.data.length > 0 && <IncidentTable incidents={recent.data.data} compact />}
      </section>
    </div>
  );
}
