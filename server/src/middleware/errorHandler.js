const mongoose = require('mongoose');
const { ZodError } = require('zod');
const AppError = require('../lib/AppError');
const config = require('../config');

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || null,
    message: issue.message,
  }));
}

// Translates any thrown error into { status, message, details } for the response.
function toHttpError(err) {
  if (err instanceof AppError) {
    return { status: err.statusCode, message: err.message, details: err.details };
  }
  if (err instanceof ZodError) {
    return { status: 400, message: 'Validation failed', details: formatZodIssues(err.issues) };
  }
  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, message: `Invalid value for ${err.path}` };
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return { status: 400, message: 'Validation failed', details };
  }
  if (err instanceof mongoose.Error.VersionError) {
    return {
      status: 409,
      message: 'This incident was changed by someone else. Reload it and try again.',
    };
  }
  // Errors raised by express.json() while reading the body.
  if (err.type === 'entity.parse.failed') {
    return { status: 400, message: 'Malformed JSON in request body' };
  }
  if (err.type === 'entity.too.large') {
    return { status: 413, message: 'Request body is too large' };
  }

  return {
    status: 500,
    message: config.isProduction ? 'Internal server error' : err.message || 'Internal server error',
  };
}

// Express recognises error handlers by their four arguments, so _next must stay.
function errorHandler(err, _req, res, _next) {
  const { status, message, details } = toHttpError(err);

  if (status >= 500 && !config.isTest) {
    console.error(err);
  }

  const body = { error: { message } };
  if (details) {
    body.error.details = details;
  }
  res.status(status).json(body);
}

module.exports = errorHandler;
