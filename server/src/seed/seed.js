const mongoose = require('mongoose');
const config = require('../config');
const Incident = require('../models/Incident');
const samples = require('./sampleIncidents');

const HOUR_MS = 60 * 60 * 1000;

function hoursAfter(date, hours) {
  return new Date(date.getTime() + hours * HOUR_MS);
}

// Builds a complete incident document, replaying its history so the timeline,
// resolvedAt and durationMs are consistent with the final status.
function buildIncident(sample, now) {
  const { hoursAgo, statusPath, notes, postmortem, ...fields } = sample;
  const createdAt = new Date(now.getTime() - hoursAgo * HOUR_MS);
  const timeline = [
    {
      type: 'created',
      message: `Incident reported with severity ${fields.severity}`,
      author: fields.reporter,
      at: createdAt,
    },
  ];

  let status = 'open';
  let resolvedAt = null;
  for (const [nextStatus, afterHours] of statusPath) {
    const at = hoursAfter(createdAt, afterHours);
    timeline.push({
      type: 'status',
      message: `Status changed from ${status} to ${nextStatus}`,
      author: fields.assignee || fields.reporter,
      at,
    });
    status = nextStatus;
    resolvedAt = nextStatus === 'resolved' ? at : null;
  }

  for (const [message, author, afterHours] of notes) {
    timeline.push({ type: 'note', message, author, at: hoursAfter(createdAt, afterHours) });
  }

  let postmortemDoc = null;
  if (postmortem && resolvedAt) {
    const writtenAt = hoursAfter(resolvedAt, 1);
    postmortemDoc = { ...postmortem, updatedAt: writtenAt };
    timeline.push({
      type: 'postmortem',
      message: 'Postmortem written',
      author: fields.assignee,
      at: writtenAt,
    });
  }

  timeline.sort((a, b) => a.at - b.at);

  return {
    ...fields,
    status,
    timeline,
    postmortem: postmortemDoc,
    resolvedAt,
    durationMs: resolvedAt ? resolvedAt - createdAt : null,
    createdAt,
    updatedAt: timeline.at(-1).at,
  };
}

async function seed() {
  if (config.isProduction) {
    throw new Error('Refusing to seed: NODE_ENV is production and seeding deletes all incidents.');
  }

  await mongoose.connect(config.mongoUri);
  const now = new Date();
  const docs = samples.map((sample) => buildIncident(sample, now));

  await Incident.deleteMany({});
  // timestamps: false keeps our historical createdAt and updatedAt values.
  await Incident.insertMany(docs, { timestamps: false });

  console.log(`Seeded ${docs.length} incidents into ${mongoose.connection.name}`);
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
