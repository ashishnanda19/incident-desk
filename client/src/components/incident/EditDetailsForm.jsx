import { useState } from 'react';
import Field from '../Field';
import { errorProps, fieldErrorsFromApi, parseTags, validateFields } from '../../lib/validation';

const EDITABLE_FIELDS = ['title', 'description', 'service', 'tags'];

export default function EditDetailsForm({ incident, onSave, onCancel }) {
  const [values, setValues] = useState({
    title: incident.title,
    description: incident.description,
    service: incident.service,
    tags: incident.tags.join(', '),
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validationErrors = validateFields(values, EDITABLE_FIELDS);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    setFormError(null);
    try {
      await onSave({
        title: values.title.trim(),
        description: values.description.trim(),
        service: values.service.trim(),
        tags: parseTags(values.tags),
      });
    } catch (err) {
      setErrors(fieldErrorsFromApi(err));
      setFormError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="edit-form" onSubmit={handleSubmit} noValidate>
      {formError && (
        <p className="error-banner" role="alert">
          {formError}
        </p>
      )}
      <Field id="edit-title" label="Title" error={errors.title}>
        <input
          id="edit-title"
          name="title"
          value={values.title}
          onChange={handleChange}
          {...errorProps('edit-title', errors.title)}
        />
      </Field>
      <Field id="edit-description" label="Description" error={errors.description}>
        <textarea
          id="edit-description"
          name="description"
          rows={4}
          value={values.description}
          onChange={handleChange}
          {...errorProps('edit-description', errors.description)}
        />
      </Field>
      <div className="form-row">
        <Field id="edit-service" label="Service" error={errors.service}>
          <input
            id="edit-service"
            name="service"
            value={values.service}
            onChange={handleChange}
            {...errorProps('edit-service', errors.service)}
          />
        </Field>
        <Field id="edit-tags" label="Tags" error={errors.tags} hint="Comma separated">
          <input
            id="edit-tags"
            name="tags"
            value={values.tags}
            onChange={handleChange}
            {...errorProps('edit-tags', errors.tags)}
          />
        </Field>
      </div>
      <div className="form-actions">
        <button type="button" className="button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
