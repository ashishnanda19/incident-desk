const request = require('supertest');
const createApp = require('../../src/app');
const Incident = require('../../src/models/Incident');
const db = require('../helpers/db');
const { validIncident, createViaApi, insertIncident } = require('../helpers/fixtures');

const app = createApp();

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('POST /api/incidents', () => {
  test('creates an incident with defaults, normalised fields and a created timeline entry', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .send(validIncident({ service: '  Payments-API ', tags: [' DB', 'db', '', 'Disk '] }))
      .expect(201);

    expect(res.body).toMatchObject({
      title: 'Checkout returns 500',
      service: 'payments-api',
      severity: 'SEV2',
      status: 'open',
      tags: ['db', 'disk'],
      resolvedAt: null,
      durationMs: null,
      postmortem: null,
    });
    expect(res.body.id).toMatch(/^[a-f\d]{24}$/);
    expect(res.body).not.toHaveProperty('_id');
    expect(res.body).not.toHaveProperty('__v');
    expect(res.body.timeline).toHaveLength(1);
    expect(res.body.timeline[0]).toMatchObject({ type: 'created', author: 'ravi' });

    const saved = await Incident.findById(res.body.id);
    expect(saved.title).toBe('Checkout returns 500');
  });

  test('rejects missing and invalid fields with 400 and field details', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .send({ title: 'ab', severity: 'SEV9', tags: 'not-an-array' })
      .expect(400);

    expect(res.body.error.message).toBe('Validation failed');
    const fields = res.body.error.details.map((detail) => detail.field);
    expect(fields).toEqual(
      expect.arrayContaining(['title', 'service', 'severity', 'reporter', 'tags']),
    );
    expect(await Incident.countDocuments()).toBe(0);
  });

  test('rejects a title longer than 120 characters', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .send(validIncident({ title: 'x'.repeat(121) }))
      .expect(400);

    expect(res.body.error.details[0]).toEqual({
      field: 'title',
      message: 'Title must be at most 120 characters',
    });
  });

  test('ignores fields the client is not allowed to set', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .send(validIncident({ status: 'resolved', durationMs: 1 }))
      .expect(201);

    expect(res.body.status).toBe('open');
    expect(res.body.durationMs).toBeNull();
  });
});

describe('GET /api/incidents', () => {
  beforeEach(async () => {
    const base = new Date('2026-12-01T10:00:00Z').getTime();
    const hour = 60 * 60 * 1000;
    await insertIncident({
      title: 'Database CPU spike',
      service: 'orders-db',
      severity: 'SEV3',
      createdAt: new Date(base),
    });
    await insertIncident({
      title: 'Login timeouts',
      service: 'auth',
      severity: 'SEV1',
      assignee: 'Maya',
      createdAt: new Date(base + hour),
    });
    await insertIncident({
      title: 'Slow search',
      service: 'search',
      severity: 'SEV4',
      status: 'investigating',
      createdAt: new Date(base + 2 * hour),
    });
    await insertIncident({
      title: 'Payment retries',
      description: 'Card gateway (v2) flaky',
      service: 'payments-api',
      severity: 'SEV2',
      status: 'resolved',
      createdAt: new Date(base + 3 * hour),
    });
  });

  test('returns items newest first with pagination meta and without heavy fields', async () => {
    const res = await request(app).get('/api/incidents').expect(200);

    expect(res.body.meta).toEqual({ page: 1, limit: 10, total: 4, totalPages: 1 });
    expect(res.body.data.map((i) => i.title)).toEqual([
      'Payment retries',
      'Slow search',
      'Login timeouts',
      'Database CPU spike',
    ]);
    expect(res.body.data[0]).not.toHaveProperty('timeline');
    expect(res.body.data[0]).not.toHaveProperty('postmortem');
    expect(res.body.data[0]).toHaveProperty('id');
  });

  test('filters by status, severity, service and assignee', async () => {
    const byStatus = await request(app).get('/api/incidents?status=investigating').expect(200);
    expect(byStatus.body.data.map((i) => i.title)).toEqual(['Slow search']);

    const bySeverity = await request(app).get('/api/incidents?severity=SEV1').expect(200);
    expect(bySeverity.body.data.map((i) => i.title)).toEqual(['Login timeouts']);

    const byService = await request(app).get('/api/incidents?service=Orders-DB').expect(200);
    expect(byService.body.data.map((i) => i.title)).toEqual(['Database CPU spike']);

    const byAssignee = await request(app).get('/api/incidents?assignee=maya').expect(200);
    expect(byAssignee.body.data.map((i) => i.title)).toEqual(['Login timeouts']);
  });

  test('treats empty filter values as not provided', async () => {
    const res = await request(app).get('/api/incidents?status=&severity=&q=').expect(200);
    expect(res.body.meta.total).toBe(4);
  });

  test('searches title, description and service case-insensitively', async () => {
    const byTitle = await request(app).get('/api/incidents?q=LOGIN').expect(200);
    expect(byTitle.body.data.map((i) => i.title)).toEqual(['Login timeouts']);

    const byService = await request(app).get('/api/incidents?q=orders').expect(200);
    expect(byService.body.data.map((i) => i.title)).toEqual(['Database CPU spike']);
  });

  test('treats regex characters in the search text literally', async () => {
    const literal = await request(app)
      .get(`/api/incidents?q=${encodeURIComponent('(v2)')}`)
      .expect(200);
    expect(literal.body.data.map((i) => i.title)).toEqual(['Payment retries']);

    const wildcard = await request(app).get('/api/incidents?q=.*').expect(200);
    expect(wildcard.body.meta.total).toBe(0);
  });

  test('sorts by oldest and by severity', async () => {
    const oldest = await request(app).get('/api/incidents?sort=oldest').expect(200);
    expect(oldest.body.data[0].title).toBe('Database CPU spike');

    const severity = await request(app).get('/api/incidents?sort=severity').expect(200);
    expect(severity.body.data.map((i) => i.severity)).toEqual(['SEV1', 'SEV2', 'SEV3', 'SEV4']);
  });

  test('paginates results', async () => {
    const page2 = await request(app).get('/api/incidents?limit=3&page=2').expect(200);
    expect(page2.body.meta).toEqual({ page: 2, limit: 3, total: 4, totalPages: 2 });
    expect(page2.body.data.map((i) => i.title)).toEqual(['Database CPU spike']);
  });

  test('rejects invalid query parameters', async () => {
    const res = await request(app)
      .get('/api/incidents?limit=51&sort=random&status=closed')
      .expect(400);
    const fields = res.body.error.details.map((detail) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['limit', 'sort', 'status']));
  });
});

describe('GET /api/incidents/:id', () => {
  test('returns the full incident including its timeline', async () => {
    const created = await createViaApi(app);
    const res = await request(app).get(`/api/incidents/${created.id}`).expect(200);

    expect(res.body.id).toBe(created.id);
    expect(res.body.timeline).toHaveLength(1);
  });

  test('returns 404 for an unknown id', async () => {
    const res = await request(app).get('/api/incidents/64b7f0c2a1b2c3d4e5f60718').expect(404);
    expect(res.body).toEqual({ error: { message: 'Incident not found' } });
  });

  test('returns 400 for a malformed id', async () => {
    const res = await request(app).get('/api/incidents/not-an-id').expect(400);
    expect(res.body.error.details).toEqual([{ field: 'id', message: 'Invalid incident id' }]);
  });
});

describe('DELETE /api/incidents/:id', () => {
  test('deletes the incident and returns 204', async () => {
    const created = await createViaApi(app);

    await request(app).delete(`/api/incidents/${created.id}`).expect(204);
    expect(await Incident.findById(created.id)).toBeNull();
  });

  test('returns 404 when the incident does not exist', async () => {
    await request(app).delete('/api/incidents/64b7f0c2a1b2c3d4e5f60718').expect(404);
  });
});
