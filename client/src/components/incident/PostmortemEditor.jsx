import { useState } from 'react';
import { formatDateTime } from '../../lib/format';

const TEXT_FIELDS = [
  { name: 'rootCause', label: 'Root cause', placeholder: 'Why did this happen?' },
  { name: 'impact', label: 'Impact', placeholder: 'Who was affected and for how long?' },
  { name: 'resolution', label: 'Resolution', placeholder: 'What fixed it?' },
];
const MAX_TEXT = 2000;
const MAX_ITEM = 200;
const MAX_ITEMS = 20;

function initialValues(postmortem) {
  return {
    rootCause: postmortem?.rootCause ?? '',
    impact: postmortem?.impact ?? '',
    resolution: postmortem?.resolution ?? '',
    actionItems: postmortem?.actionItems ?? [],
  };
}

export default function PostmortemEditor({ incident, onSave }) {
  const isResolved = incident.status === 'resolved';
  const [values, setValues] = useState(() => initialValues(incident.postmortem));
  const [newItem, setNewItem] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  function setField(name, value) {
    setValues((previous) => ({ ...previous, [name]: value }));
  }

  function updateItem(index, changes) {
    setField(
      'actionItems',
      values.actionItems.map((item, i) => (i === index ? { ...item, ...changes } : item)),
    );
  }

  function removeItem(index) {
    setField(
      'actionItems',
      values.actionItems.filter((_, i) => i !== index),
    );
  }

  function addItem() {
    const text = newItem.trim();
    if (!text) return;
    if (values.actionItems.length >= MAX_ITEMS) {
      setError(`At most ${MAX_ITEMS} action items are allowed`);
      return;
    }
    setField('actionItems', [...values.actionItems, { text, done: false }]);
    setNewItem('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (values.actionItems.some((item) => !item.text.trim())) {
      setError('Action items cannot be empty');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(values);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!isResolved && !incident.postmortem) {
    return (
      <p className="muted">
        The postmortem can be written once the incident is resolved. Capture findings as notes in
        the meantime.
      </p>
    );
  }

  return (
    <form className="postmortem" onSubmit={handleSubmit} noValidate>
      {!isResolved && (
        <p className="info-banner">
          This incident was reopened. The postmortem is read-only until it is resolved again.
        </p>
      )}
      <fieldset disabled={!isResolved || saving}>
        {TEXT_FIELDS.map(({ name, label, placeholder }) => (
          <div className="field" key={name}>
            <label htmlFor={`pm-${name}`}>{label}</label>
            <textarea
              id={`pm-${name}`}
              rows={3}
              maxLength={MAX_TEXT}
              value={values[name]}
              placeholder={placeholder}
              onChange={(event) => setField(name, event.target.value)}
            />
          </div>
        ))}

        <div className="field">
          <span className="field-label">Action items</span>
          {values.actionItems.length === 0 && <p className="muted">No action items yet.</p>}
          <ul className="action-items">
            {values.actionItems.map((item, index) => (
              <li key={index}>
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={(event) => updateItem(index, { done: event.target.checked })}
                  aria-label={`Mark "${item.text}" as done`}
                />
                <input
                  value={item.text}
                  maxLength={MAX_ITEM}
                  onChange={(event) => updateItem(index, { text: event.target.value })}
                  aria-label={`Action item ${index + 1}`}
                  className={item.done ? 'done' : undefined}
                />
                <button
                  type="button"
                  className="button button-small button-ghost"
                  onClick={() => removeItem(index)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <div className="inline-input">
            <input
              value={newItem}
              maxLength={MAX_ITEM}
              onChange={(event) => setNewItem(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addItem();
                }
              }}
              placeholder="e.g. Alert when the connection pool is 80% full"
              aria-label="New action item"
            />
            <button type="button" className="button" onClick={addItem}>
              Add item
            </button>
          </div>
        </div>
      </fieldset>

      <div className="form-actions">
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {incident.postmortem && (
          <span className="muted">Last saved {formatDateTime(incident.postmortem.updatedAt)}</span>
        )}
        {isResolved && (
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save postmortem'}
          </button>
        )}
      </div>
    </form>
  );
}
