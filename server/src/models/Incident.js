const mongoose = require('mongoose');
const { SEVERITIES, STATUSES, TIMELINE_TYPES } = require('../lib/constants');
const { canTransition } = require('../lib/transitions');
const AppError = require('../lib/AppError');

const { Schema } = mongoose;

const timelineEntrySchema = new Schema(
  {
    // "type" is a reserved key in Mongoose schemas, so it needs the long form.
    type: { type: String, enum: TIMELINE_TYPES, required: true },
    message: { type: String, required: true, maxlength: 1000 },
    author: { type: String, required: true, maxlength: 60 },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const actionItemSchema = new Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 200 },
    done: { type: Boolean, default: false },
  },
  { _id: false },
);

const postmortemSchema = new Schema(
  {
    rootCause: { type: String, default: '', maxlength: 2000 },
    impact: { type: String, default: '', maxlength: 2000 },
    resolution: { type: String, default: '', maxlength: 2000 },
    actionItems: { type: [actionItemSchema], default: [] },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const incidentSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    service: { type: String, required: true, trim: true, lowercase: true, maxlength: 60 },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: STATUSES, default: 'open' },
    assignee: { type: String, default: '', trim: true, maxlength: 60 },
    reporter: { type: String, required: true, trim: true, maxlength: 60 },
    tags: { type: [String], default: [] },
    timeline: { type: [timelineEntrySchema], default: [] },
    postmortem: { type: postmortemSchema, default: null },
    resolvedAt: { type: Date, default: null },
    // Stored when the incident is resolved so MTTR is a simple $avg in the stats query.
    durationMs: { type: Number, default: null },
  },
  {
    timestamps: true,
    // Rejects a save if the document changed in the database after we loaded it.
    optimisticConcurrency: true,
    toJSON: {
      versionKey: false,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  },
);

// Serves the default unfiltered list (newest and oldest sorts).
incidentSchema.index({ createdAt: -1 });
incidentSchema.index({ status: 1, createdAt: -1 });
incidentSchema.index({ severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1 });

incidentSchema.methods.addTimelineEntry = function addTimelineEntry(type, message, author) {
  this.timeline.push({ type, message, author, at: new Date() });
};

/**
 * Moves the incident to a new status, enforcing the transition map and keeping
 * resolvedAt / durationMs in sync. Throws a 409 AppError for illegal transitions.
 */
incidentSchema.methods.changeStatus = function changeStatus(nextStatus, author) {
  const previousStatus = this.status;

  if (!canTransition(previousStatus, nextStatus)) {
    throw AppError.conflict(`Cannot change status from ${previousStatus} to ${nextStatus}`);
  }

  this.status = nextStatus;

  if (nextStatus === 'resolved') {
    this.resolvedAt = new Date();
    this.durationMs = this.resolvedAt.getTime() - this.createdAt.getTime();
  } else if (previousStatus === 'resolved') {
    this.resolvedAt = null;
    this.durationMs = null;
  }

  this.addTimelineEntry('status', `Status changed from ${previousStatus} to ${nextStatus}`, author);
};

module.exports = mongoose.model('Incident', incidentSchema);
