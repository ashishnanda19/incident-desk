const request = require('supertest');
const Incident = require('../../src/models/Incident');

const validIncident = (overrides = {}) => ({
  title: 'Checkout returns 500',
  description: 'Payments API fails for card payments',
  service: 'payments-api',
  severity: 'SEV2',
  assignee: 'ana',
  reporter: 'ravi',
  tags: ['payments'],
  ...overrides,
});

// Creates an incident through the API, exactly like the client would.
async function createViaApi(app, overrides) {
  const res = await request(app).post('/api/incidents').send(validIncident(overrides)).expect(201);
  return res.body;
}

// Inserts directly with the model so tests can control createdAt and other system fields.
async function insertIncident(overrides = {}) {
  return Incident.create({ ...validIncident(), ...overrides });
}

module.exports = { validIncident, createViaApi, insertIncident };
