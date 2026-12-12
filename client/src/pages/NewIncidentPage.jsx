import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuthor } from '../context/AuthorContext';
import Field from '../components/Field';
import { SEVERITIES, SEVERITY_LABELS } from '../lib/constants';
import { errorProps, fieldErrorsFromApi, parseTags, validateFields } from '../lib/validation';

export default function NewIncidentPage() {
  const navigate = useNavigate();
  const { author } = useAuthor();
  const [values, setValues] = useState({
    title: '',
    description: '',
    service: '',
    severity: 'SEV3',
    assignee: '',
    reporter: author,
    tags: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
    // Clear a field's error as soon as the user edits it.
    if (errors[name]) setErrors((previous) => ({ ...previous, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validationErrors = validateFields(values);
    setErrors(validationErrors);
    setFormError(null);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      const created = await api.createIncident({
        title: values.title.trim(),
        description: values.description.trim(),
        service: values.service.trim(),
        severity: values.severity,
        assignee: values.assignee.trim(),
        reporter: values.reporter.trim(),
        tags: parseTags(values.tags),
      });
      navigate(`/incidents/${created.id}`);
    } catch (err) {
      setErrors(fieldErrorsFromApi(err));
      setFormError(err.message);
      setSubmitting(false);
    }
  }

  const inputProps = (name) => ({
    id: name,
    name,
    value: values[name],
    onChange: handleChange,
    ...errorProps(name, errors[name]),
  });

  return (
    <div className="page page-narrow">
      <Link to="/incidents" className="back-link">
        Back to incidents
      </Link>
      <h1>Report an incident</h1>
      <p className="muted">Capture what you know now. You can update everything later.</p>

      <form className="panel form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <p className="error-banner" role="alert">
            {formError}
          </p>
        )}

        <Field id="title" label="Title" error={errors.title} hint="3 to 120 characters">
          <input {...inputProps('title')} placeholder="e.g. Checkout API returning 502" autoFocus />
        </Field>

        <Field id="description" label="Description" error={errors.description} hint="Optional">
          <textarea
            {...inputProps('description')}
            rows={4}
            placeholder="Symptoms, affected users, links to dashboards or alerts"
          />
        </Field>

        <div className="form-row">
          <Field id="service" label="Service" error={errors.service}>
            <input {...inputProps('service')} placeholder="e.g. payments-api" />
          </Field>
          <Field id="severity" label="Severity" error={errors.severity}>
            <select {...inputProps('severity')}>
              {SEVERITIES.map((severity) => (
                <option key={severity} value={severity}>
                  {severity} - {SEVERITY_LABELS[severity]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="form-row">
          <Field id="reporter" label="Reporter" error={errors.reporter}>
            <input {...inputProps('reporter')} placeholder="Your name" />
          </Field>
          <Field id="assignee" label="Assignee" error={errors.assignee} hint="Optional">
            <input {...inputProps('assignee')} placeholder="Who is on it?" />
          </Field>
        </div>

        <Field id="tags" label="Tags" error={errors.tags} hint="Optional, comma separated">
          <input {...inputProps('tags')} placeholder="e.g. database, deploy" />
        </Field>

        <div className="form-actions">
          <Link to="/incidents" className="button">
            Cancel
          </Link>
          <button type="submit" className="button button-primary" disabled={submitting}>
            {submitting ? 'Reporting...' : 'Report incident'}
          </button>
        </div>
      </form>
    </div>
  );
}
