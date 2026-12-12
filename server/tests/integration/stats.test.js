const request = require('supertest');
const createApp = require('../../src/app');
const db = require('../helpers/db');
const { insertIncident } = require('../helpers/fixtures');
const { toDayKey } = require('../../src/lib/dates');

const app = createApp();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('GET /api/stats', () => {
  test('returns zeroed stats for an empty database', async () => {
    const res = await request(app).get('/api/stats').expect(200);

    expect(res.body).toMatchObject({
      total: 0,
      active: 0,
      byStatus: { open: 0, investigating: 0, mitigated: 0, resolved: 0 },
      activeBySeverity: { SEV1: 0, SEV2: 0, SEV3: 0, SEV4: 0 },
      mttrMs: null,
      resolvedCount: 0,
    });
    expect(res.body.openedLast7Days).toHaveLength(7);
    expect(res.body.openedLast7Days.every((day) => day.count === 0)).toBe(true);
  });

  test('counts incidents by status and active incidents by severity', async () => {
    await insertIncident({ status: 'open', severity: 'SEV1' });
    await insertIncident({ status: 'investigating', severity: 'SEV1' });
    await insertIncident({ status: 'mitigated', severity: 'SEV3' });
    await insertIncident({ status: 'resolved', severity: 'SEV1', durationMs: HOUR });

    const res = await request(app).get('/api/stats').expect(200);

    expect(res.body.total).toBe(4);
    expect(res.body.active).toBe(3);
    expect(res.body.byStatus).toEqual({ open: 1, investigating: 1, mitigated: 1, resolved: 1 });
    // The resolved SEV1 incident is not active, so it is not counted here.
    expect(res.body.activeBySeverity).toEqual({ SEV1: 2, SEV2: 0, SEV3: 1, SEV4: 0 });
  });

  test('computes MTTR as the average duration of resolved incidents', async () => {
    await insertIncident({ status: 'resolved', durationMs: 1 * HOUR });
    await insertIncident({ status: 'resolved', durationMs: 3 * HOUR });
    await insertIncident({ status: 'open' });

    const res = await request(app).get('/api/stats').expect(200);

    expect(res.body.mttrMs).toBe(2 * HOUR);
    expect(res.body.resolvedCount).toBe(2);
  });

  test('counts MTTR for incidents resolved through the API', async () => {
    const incident = await insertIncident({ createdAt: new Date(Date.now() - 4 * HOUR) });
    await request(app)
      .patch(`/api/incidents/${incident.id}`)
      .send({ status: 'resolved' })
      .expect(200);

    const res = await request(app).get('/api/stats').expect(200);

    expect(res.body.mttrMs).toBeGreaterThanOrEqual(4 * HOUR);
    expect(res.body.mttrMs).toBeLessThan(4 * HOUR + 60 * 1000);
  });

  test('returns incidents opened per day for the last 7 days with zero-filled gaps', async () => {
    const now = Date.now();
    await insertIncident({ createdAt: new Date(now) });
    await insertIncident({ createdAt: new Date(now) });
    await insertIncident({ createdAt: new Date(now - 3 * DAY) });
    await insertIncident({ createdAt: new Date(now - 30 * DAY) });

    const res = await request(app).get('/api/stats').expect(200);
    const days = res.body.openedLast7Days;

    expect(days).toHaveLength(7);
    expect(days.at(-1)).toEqual({ date: toDayKey(new Date(now)), count: 2 });
    expect(days.at(-4)).toEqual({ date: toDayKey(new Date(now - 3 * DAY)), count: 1 });
    expect(days.reduce((sum, day) => sum + day.count, 0)).toBe(3);
  });
});
