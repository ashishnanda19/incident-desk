const Incident = require('../models/Incident');
const AppError = require('../lib/AppError');
const escapeRegex = require('../lib/escapeRegex');
const { SORT_OPTIONS } = require('../lib/constants');

const DEFAULT_AUTHOR = 'anonymous';

// The client sends an empty string when the user has not typed a name.
const authorOrDefault = (author) => author || DEFAULT_AUTHOR;

async function findIncidentOr404(id) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw AppError.notFound('Incident not found');
  }
  return incident;
}

function buildListFilter({ status, severity, service, assignee, q }) {
  const filter = {};

  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (service) filter.service = service;
  // Case-insensitive exact match, so "Ana" finds incidents assigned to "ana".
  if (assignee) filter.assignee = new RegExp(`^${escapeRegex(assignee)}$`, 'i');
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: pattern }, { description: pattern }, { service: pattern }];
  }

  return filter;
}

function describeAssignment(previous, next) {
  if (!next) return `Unassigned (was ${previous})`;
  if (!previous) return `Assigned to ${next}`;
  return `Reassigned from ${previous} to ${next}`;
}

async function listIncidents(req, res) {
  const { page, limit, sort, ...filters } = req.valid.query;
  const filter = buildListFilter(filters);

  const [data, total] = await Promise.all([
    Incident.find(filter)
      .select('-timeline -postmortem')
      // _id as the last sort key keeps page boundaries stable when other keys tie.
      .sort({ ...SORT_OPTIONS[sort], _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Incident.countDocuments(filter),
  ]);

  res.json({
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

async function createIncident(req, res) {
  const incident = new Incident(req.valid.body);
  incident.addTimelineEntry(
    'created',
    `Incident reported with severity ${incident.severity}`,
    incident.reporter,
  );
  await incident.save();

  res.status(201).json(incident);
}

async function getIncident(req, res) {
  const incident = await findIncidentOr404(req.valid.params.id);
  res.json(incident);
}

async function updateIncident(req, res) {
  const { author: rawAuthor, status, severity, assignee, ...fields } = req.valid.body;
  const author = authorOrDefault(rawAuthor);
  const incident = await findIncidentOr404(req.valid.params.id);

  if (status !== undefined) {
    incident.changeStatus(status, author);
  }

  if (severity !== undefined && severity !== incident.severity) {
    incident.addTimelineEntry(
      'severity',
      `Severity changed from ${incident.severity} to ${severity}`,
      author,
    );
    incident.severity = severity;
  }

  if (assignee !== undefined && assignee !== incident.assignee) {
    incident.addTimelineEntry(
      'assignment',
      describeAssignment(incident.assignee, assignee),
      author,
    );
    incident.assignee = assignee;
  }

  // Remaining fields (title, description, service, tags) are plain edits without a timeline entry.
  incident.set(fields);
  await incident.save();

  res.json(incident);
}

async function addNote(req, res) {
  const { message, author } = req.valid.body;
  const incident = await findIncidentOr404(req.valid.params.id);

  incident.addTimelineEntry('note', message, authorOrDefault(author));
  await incident.save();

  res.status(201).json(incident);
}

async function updatePostmortem(req, res) {
  const { author, ...postmortem } = req.valid.body;
  const incident = await findIncidentOr404(req.valid.params.id);

  if (incident.status !== 'resolved') {
    throw AppError.conflict('A postmortem can only be written for a resolved incident');
  }

  const isFirstVersion = !incident.postmortem;
  incident.postmortem = { ...postmortem, updatedAt: new Date() };
  incident.addTimelineEntry(
    'postmortem',
    isFirstVersion ? 'Postmortem written' : 'Postmortem updated',
    authorOrDefault(author),
  );
  await incident.save();

  res.json(incident);
}

async function deleteIncident(req, res) {
  const incident = await Incident.findByIdAndDelete(req.valid.params.id);
  if (!incident) {
    throw AppError.notFound('Incident not found');
  }
  res.status(204).end();
}

module.exports = {
  listIncidents,
  createIncident,
  getIncident,
  updateIncident,
  addNote,
  updatePostmortem,
  deleteIncident,
};
