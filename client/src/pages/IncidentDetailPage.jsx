import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuthor } from '../context/AuthorContext';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import { EmptyState, ErrorBanner, Loading } from '../components/Feedback';
import StatusActions from '../components/StatusActions';
import Timeline from '../components/incident/Timeline';
import NoteForm from '../components/incident/NoteForm';
import TriagePanel from '../components/incident/TriagePanel';
import EditDetailsForm from '../components/incident/EditDetailsForm';
import PostmortemEditor from '../components/incident/PostmortemEditor';
import DeleteIncident from '../components/incident/DeleteIncident';
import { formatDateTime, formatDuration, formatRelative } from '../lib/format';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { author } = useAuthor();
  const load = useCallback((signal) => api.getIncident(id, signal), [id]);
  const { data: incident, error, loading, reload, setData } = useAsync(load);
  const [editing, setEditing] = useState(false);
  const [statusError, setStatusError] = useState(null);
  const [changingStatus, setChangingStatus] = useState(false);

  // Every write returns the updated incident, which replaces what is on screen.
  async function save(request) {
    const updated = await request;
    setData(updated);
    return updated;
  }

  const update = (changes) => save(api.updateIncident(id, { ...changes, author }));

  async function changeStatus(status) {
    setChangingStatus(true);
    setStatusError(null);
    try {
      await update({ status });
    } catch (err) {
      setStatusError(err.message);
    } finally {
      setChangingStatus(false);
    }
  }

  if (error?.status === 404) {
    return (
      <EmptyState title="Incident not found">
        <p className="muted">It may have been deleted.</p>
        <Link to="/incidents" className="button">
          Back to incidents
        </Link>
      </EmptyState>
    );
  }
  if (error) return <ErrorBanner error={error} onRetry={reload} />;
  // Also covers navigating from one incident to another while the new one loads.
  if (loading && incident?.id !== id) return <Loading label="Loading incident..." />;

  return (
    <div className="page">
      <Link to="/incidents" className="back-link">
        Back to incidents
      </Link>

      <header className="incident-header">
        <div className="incident-badges">
          <SeverityBadge severity={incident.severity} />
          <StatusBadge status={incident.status} />
        </div>
        <h1>{incident.title}</h1>
        <p className="muted">
          <span className="incident-service">{incident.service}</span> · reported by{' '}
          {incident.reporter} {formatRelative(incident.createdAt)}
          {incident.durationMs !== null && (
            <> · resolved in {formatDuration(incident.durationMs)}</>
          )}
        </p>
        <StatusActions status={incident.status} onChange={changeStatus} disabled={changingStatus} />
        {statusError && (
          <p className="field-error" role="alert">
            {statusError}
          </p>
        )}
      </header>

      <div className="detail-grid">
        <div className="detail-main">
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Details</h2>
              {!editing && (
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => setEditing(true)}
                >
                  Edit
                </button>
              )}
            </div>
            {editing ? (
              <EditDetailsForm
                incident={incident}
                onCancel={() => setEditing(false)}
                onSave={async (changes) => {
                  await update(changes);
                  setEditing(false);
                }}
              />
            ) : (
              <p className="description">
                {incident.description || <span className="muted">No description.</span>}
              </p>
            )}
          </section>

          <section className="panel">
            <h2 className="panel-title">Timeline</h2>
            <NoteForm onSubmit={(message) => save(api.addNote(id, { message, author }))} />
            <Timeline entries={incident.timeline} />
          </section>

          <section className="panel" id="postmortem">
            <h2 className="panel-title">Postmortem</h2>
            <PostmortemEditor
              key={incident.postmortem?.updatedAt ?? 'new'}
              incident={incident}
              onSave={(postmortem) => save(api.savePostmortem(id, { ...postmortem, author }))}
            />
          </section>
        </div>

        <aside className="detail-side">
          <TriagePanel key={incident.assignee} incident={incident} onUpdate={update} />

          <section className="panel">
            <h2 className="panel-title">Facts</h2>
            <dl className="facts">
              <dt>Service</dt>
              <dd>{incident.service}</dd>
              <dt>Reporter</dt>
              <dd>{incident.reporter}</dd>
              <dt>Opened</dt>
              <dd>{formatDateTime(incident.createdAt)}</dd>
              <dt>Resolved</dt>
              <dd>{incident.resolvedAt ? formatDateTime(incident.resolvedAt) : '-'}</dd>
              <dt>Time to resolve</dt>
              <dd>{formatDuration(incident.durationMs)}</dd>
              <dt>Tags</dt>
              <dd>
                {incident.tags.length > 0 ? (
                  <span className="tags">
                    {incident.tags.map((tag) => (
                      <span key={tag} className="tag">
                        {tag}
                      </span>
                    ))}
                  </span>
                ) : (
                  '-'
                )}
              </dd>
            </dl>
          </section>

          <section className="panel">
            <DeleteIncident
              onDelete={async () => {
                await api.deleteIncident(id);
                navigate('/incidents', { replace: true });
              }}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}
