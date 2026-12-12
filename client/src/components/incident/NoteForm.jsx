import { useState } from 'react';

const MAX_LENGTH = 1000;

export default function NoteForm({ onSubmit }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const text = message.trim();
    if (!text) {
      setError('Write a note before adding it');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit(text);
      setMessage('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="note-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="note" className="visually-hidden">
        Add a note
      </label>
      <textarea
        id="note"
        rows={3}
        value={message}
        maxLength={MAX_LENGTH}
        onChange={(event) => setMessage(event.target.value)}
        placeholder="What did you find or change? e.g. Rolled back deploy 42"
      />
      <div className="note-form-footer">
        {error ? (
          <p className="field-error">{error}</p>
        ) : (
          <span className="muted">
            {message.length}/{MAX_LENGTH}
          </span>
        )}
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? 'Adding...' : 'Add note'}
        </button>
      </div>
    </form>
  );
}
