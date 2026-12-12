const { z } = require('zod');
const {
  SEVERITIES,
  STATUSES,
  SORT_OPTIONS,
  PAGE_LIMIT_MAX,
  PAGE_LIMIT_DEFAULT,
} = require('../lib/constants');

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

const personName = z.string().trim().max(60, 'Must be at most 60 characters');

const tags = z
  .array(z.string().trim().toLowerCase().max(30, 'Each tag must be at most 30 characters'))
  .max(10, 'At most 10 tags are allowed')
  .transform((values) => [...new Set(values.filter(Boolean))]);

const incidentFields = {
  title: z
    .string({ error: 'Title is required' })
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(120, 'Title must be at most 120 characters'),
  description: z.string().trim().max(2000, 'Description must be at most 2000 characters'),
  service: z
    .string({ error: 'Service is required' })
    .trim()
    .toLowerCase()
    .min(1, 'Service is required')
    .max(60, 'Service must be at most 60 characters'),
  severity: z.enum(SEVERITIES, { error: `Severity must be one of ${SEVERITIES.join(', ')}` }),
  assignee: personName,
  tags,
};

// Query strings arrive as "" when a filter is cleared, so treat empty as "not provided".
const optionalQuery = (schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const idParams = z.object({
  id: z.string().regex(OBJECT_ID_PATTERN, 'Invalid incident id'),
});

const listQuery = z.object({
  page: optionalQuery(z.coerce.number().int().min(1)).default(1),
  limit: optionalQuery(z.coerce.number().int().min(1).max(PAGE_LIMIT_MAX)).default(
    PAGE_LIMIT_DEFAULT,
  ),
  status: optionalQuery(z.enum(STATUSES)),
  severity: optionalQuery(z.enum(SEVERITIES)),
  service: optionalQuery(z.string().trim().toLowerCase().max(60)),
  assignee: optionalQuery(personName),
  q: optionalQuery(z.string().trim().max(100)),
  sort: optionalQuery(z.enum(Object.keys(SORT_OPTIONS))).default('newest'),
});

const createIncidentBody = z.object({
  ...incidentFields,
  description: incidentFields.description.default(''),
  assignee: incidentFields.assignee.default(''),
  tags: incidentFields.tags.default([]),
  reporter: z
    .string({ error: 'Reporter is required' })
    .trim()
    .min(1, 'Reporter is required')
    .max(60, 'Must be at most 60 characters'),
});

const updateIncidentBody = z
  .object({
    ...incidentFields,
    status: z.enum(STATUSES, { error: `Status must be one of ${STATUSES.join(', ')}` }),
    author: personName,
  })
  .partial()
  .refine((body) => Object.keys(body).some((key) => key !== 'author'), {
    message: 'Provide at least one field to update',
  });

const noteBody = z.object({
  message: z
    .string({ error: 'Note message is required' })
    .trim()
    .min(1, 'Note cannot be empty')
    .max(1000, 'Note must be at most 1000 characters'),
  author: personName.optional(),
});

const longText = z.string().trim().max(2000, 'Must be at most 2000 characters').default('');

const postmortemBody = z.object({
  rootCause: longText,
  impact: longText,
  resolution: longText,
  actionItems: z
    .array(
      z.object({
        text: z
          .string()
          .trim()
          .min(1, 'Action item cannot be empty')
          .max(200, 'Action item must be at most 200 characters'),
        done: z.boolean().default(false),
      }),
    )
    .max(20, 'At most 20 action items are allowed')
    .default([]),
  author: personName.optional(),
});

module.exports = {
  idParams,
  listQuery,
  createIncidentBody,
  updateIncidentBody,
  noteBody,
  postmortemBody,
};
