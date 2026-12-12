import { useState } from 'react';
import { SEVERITIES, SEVERITY_LABELS } from '../../lib/constants';
import { validateFields } from '../../lib/validation';

// Severity and assignee changes are recorded in the timeline, so they have their own controls.
export default function TriagePanel({ incident, onUpdate }) {
  const [assignee, setAssignee] = useState(incident.assignee);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function save(changes) {
    setSaving(true);
    setError(null);
    try {
      await onUpdate(changes);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleAssigneeSubmit(event) {
    event.preventDefault();
    const validationError = validateFields({ assignee }, ['assignee']).assignee;
    if (validationError) {
      setError(validationError);
      return;
    }
    save({ assignee: assignee.trim() });
  }

  return (
    <section className="panel">
      <h2 className="panel-title">Triage</h2>
      <div className="field">
        <label htmlFor="severity">Severity</label>
        <select
          id="severity"
          value={incident.severity}
          disabled={saving}
          onChange={(event) => save({ severity: event.target.value })}
        >
          {SEVERITIES.map((severity) => (
            <option key={severity} value={severity}>
              {severity} - {SEVERITY_LABELS[severity]}
            </option>
          ))}
        </select>
      </div>
      <form className="field" onSubmit={handleAssigneeSubmit} noValidate>
        <label htmlFor="assignee">Assignee</label>
        <div className="inline-input">
          <input
            id="assignee"
            value={assignee}
            maxLength={60}
            onChange={(event) => setAssignee(event.target.value)}
            placeholder="Unassigned"
          />
          <button
            type="submit"
            className="button"
            disabled={saving || assignee.trim() === incident.assignee}
          >
            Save
          </button>
        </div>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
