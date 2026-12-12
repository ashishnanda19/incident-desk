const express = require('express');
const mongoose = require('mongoose');
const request = require('supertest');
const createApp = require('../../src/app');
const errorHandler = require('../../src/middleware/errorHandler');
const config = require('../../src/config');
const Incident = require('../../src/models/Incident');
const db = require('../helpers/db');
const { insertIncident } = require('../helpers/fixtures');

const app = createApp();

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

// A tiny app that throws a chosen error from an async route, to exercise the error handler.
function appThrowing(error) {
  const testApp = express();
  testApp.get('/boom', async () => {
    throw error;
  });
  testApp.use(errorHandler);
  return testApp;
}

describe('error handling', () => {
  test('GET /api/health reports the database connection', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'connected' });
  });

  test('unknown API routes return 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/does-not-exist').expect(404);
    expect(res.body).toEqual({ error: { message: 'Route not found: GET /api/does-not-exist' } });
  });

  test('malformed JSON returns 400', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set('Content-Type', 'application/json')
      .send('{"title": "broken"')
      .expect(400);
    expect(res.body).toEqual({ error: { message: 'Malformed JSON in request body' } });
  });

  test('a rejected promise in an async route reaches the error handler as a 500', async () => {
    const res = await request(appThrowing(new Error('database exploded')))
      .get('/boom')
      .expect(500);
    expect(res.body).toEqual({ error: { message: 'database exploded' } });
  });

  test('500 errors hide internal messages in production', async () => {
    const original = config.isProduction;
    config.isProduction = true;
    try {
      const res = await request(appThrowing(new Error('secret stack detail')))
        .get('/boom')
        .expect(500);
      expect(res.body).toEqual({ error: { message: 'Internal server error' } });
    } finally {
      config.isProduction = original;
    }
  });

  test('a Mongoose CastError becomes 400', async () => {
    const castError = new mongoose.Error.CastError('ObjectId', 'abc', '_id');
    const res = await request(appThrowing(castError)).get('/boom').expect(400);
    expect(res.body).toEqual({ error: { message: 'Invalid value for _id' } });
  });

  test('a Mongoose ValidationError becomes 400 with field details', async () => {
    const validationError = await new Incident({}).validate().catch((err) => err);
    const res = await request(appThrowing(validationError)).get('/boom').expect(400);
    expect(res.body.error.message).toBe('Validation failed');
    expect(res.body.error.details.map((d) => d.field)).toEqual(
      expect.arrayContaining(['title', 'service', 'severity', 'reporter']),
    );
  });

  test('concurrent edits raise a VersionError, which becomes 409', async () => {
    const incident = await insertIncident();
    const firstCopy = await Incident.findById(incident.id);
    const secondCopy = await Incident.findById(incident.id);

    firstCopy.title = 'Edited by first user';
    await firstCopy.save();

    secondCopy.title = 'Edited by second user';
    const versionError = await secondCopy.save().catch((err) => err);
    expect(versionError).toBeInstanceOf(mongoose.Error.VersionError);

    const res = await request(appThrowing(versionError)).get('/boom').expect(409);
    expect(res.body.error.message).toMatch(/changed by someone else/);
  });
});
