import { useState } from 'react';

// Delete needs a second click, so an incident is never removed by accident.
export default function DeleteIncident({ onDelete }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      await onDelete();
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  }

  if (!confirming) {
    return (
      <button
        type="button"
        className="button button-danger-outline"
        onClick={() => setConfirming(true)}
      >
        Delete incident
      </button>
    );
  }

  return (
    <div className="confirm-delete" role="alertdialog" aria-labelledby="confirm-delete-text">
      <p id="confirm-delete-text">Delete this incident and its timeline? This cannot be undone.</p>
      {error && <p className="field-error">{error}</p>}
      <div className="form-actions">
        <button
          type="button"
          className="button"
          onClick={() => setConfirming(false)}
          disabled={deleting}
        >
          Cancel
        </button>
        <button
          type="button"
          className="button button-danger"
          onClick={handleDelete}
          disabled={deleting}
        >
          {deleting ? 'Deleting...' : 'Yes, delete'}
        </button>
      </div>
    </div>
  );
}
