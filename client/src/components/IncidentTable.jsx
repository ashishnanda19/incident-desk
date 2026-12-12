import { Link } from 'react-router-dom';
import { SeverityBadge, StatusBadge } from './Badges';
import { formatDuration, formatRelative } from '../lib/format';

export default function IncidentTable({ incidents, compact = false }) {
  return (
    <div className="table-wrap">
      <table className="incident-table">
        <thead>
          <tr>
            <th scope="col">Severity</th>
            <th scope="col">Incident</th>
            <th scope="col">Status</th>
            {!compact && (
              <th scope="col" className="hide-sm">
                Assignee
              </th>
            )}
            <th scope="col" className="hide-sm">
              Opened
            </th>
            {!compact && (
              <th scope="col" className="hide-sm">
                Duration
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr key={incident.id}>
              <td>
                <SeverityBadge severity={incident.severity} />
              </td>
              <td>
                <Link to={`/incidents/${incident.id}`} className="incident-link">
                  {incident.title}
                </Link>
                <span className="incident-service">{incident.service}</span>
              </td>
              <td>
                <StatusBadge status={incident.status} />
              </td>
              {!compact && (
                <td className="hide-sm">
                  {incident.assignee || <span className="muted">Unassigned</span>}
                </td>
              )}
              <td className="hide-sm" title={incident.createdAt}>
                {formatRelative(incident.createdAt)}
              </td>
              {!compact && <td className="hide-sm">{formatDuration(incident.durationMs)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
