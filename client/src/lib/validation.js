import { SEVERITIES } from './constants';

// Splits "db, Disk ,db" into ["db", "disk"], matching how the server normalises tags.
export function parseTags(text) {
  const tags = text
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(tags)];
}

function checkLength(value, { label, min = 0, max }) {
  const length = value.trim().length;
  if (min > 0 && length === 0) return `${label} is required`;
  if (length < min) return `${label} must be at least ${min} characters`;
  if (length > max) return `${label} must be at most ${max} characters`;
  return null;
}

// One rule per form field, mirroring the server's Zod schemas.
const RULES = {
  title: (value) => checkLength(value, { label: 'Title', min: 3, max: 120 }),
  description: (value) => checkLength(value, { label: 'Description', max: 2000 }),
  service: (value) => checkLength(value, { label: 'Service', min: 1, max: 60 }),
  severity: (value) =>
    SEVERITIES.includes(value) ? null : `Severity must be one of ${SEVERITIES.join(', ')}`,
  reporter: (value) => checkLength(value, { label: 'Reporter', min: 1, max: 60 }),
  assignee: (value) => checkLength(value, { label: 'Assignee', max: 60 }),
  tags: (value) => {
    const tags = parseTags(value);
    if (tags.length > 10) return 'At most 10 tags are allowed';
    if (tags.some((tag) => tag.length > 30)) return 'Each tag must be at most 30 characters';
    return null;
  },
};

/**
 * Validates the given fields of a form. Returns an object like { title: 'message' }
 * containing only the fields that have an error, so an empty object means valid.
 */
export function validateFields(values, fields = Object.keys(RULES)) {
  const errors = {};
  for (const field of fields) {
    const message = RULES[field](values[field] ?? '');
    if (message) errors[field] = message;
  }
  return errors;
}

// Turns server error details [{ field, message }] into the same { field: message } shape.
export function fieldErrorsFromApi(error) {
  const errors = {};
  for (const detail of error?.details ?? []) {
    if (detail.field && !errors[detail.field]) errors[detail.field] = detail.message;
  }
  return errors;
}

// Accessibility props that link an input to the error message rendered by <Field>.
export function errorProps(id, error) {
  return error ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {};
}
