const request = require('supertest');
const createApp = require('../../src/app');
const Incident = require('../../src/models/Incident');
const db = require('../helpers/db');
const { createViaApi, insertIncident } = require('../helpers/fixtures');

const app = createApp();

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

const patch = (id, body) => request(app).patch(`/api/incidents/${id}`).send(body);

describe('PATCH /api/incidents/:id', () => {
  test('applies an allowed status transition and records it in the timeline', async () => {
    const created = await createViaApi(app);

    const res = await patch(created.id, { status: 'investigating', author: 'ana' }).expect(200);

    expect(res.body.status).toBe('investigating');
    expect(res.body.timeline.at(-1)).toMatchObject({
      type: 'status',
      message: 'Status changed from open to investigating',
      author: 'ana',
    });
  });

  test('rejects an illegal transition with 409 and leaves the incident unchanged', async () => {
    const created = await createViaApi(app);
    await patch(created.id, { status: 'mitigated' }).expect(200);

    const res = await patch(created.id, { status: 'open' }).expect(409);

    expect(res.body.error.message).toBe('Cannot change status from mitigated to open');
    const saved = await Incident.findById(created.id);
    expect(saved.status).toBe('mitigated');
  });

  test('rejects an unknown status value with 400', async () => {
    const created = await createViaApi(app);
    await patch(created.id, { status: 'closed' }).expect(400);
  });

  test('sets resolvedAt and durationMs when resolved', async () => {
    const createdAt = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const incident = await insertIncident({ createdAt });

    const res = await patch(incident.id, { status: 'resolved' }).expect(200);

    expect(res.body.resolvedAt).not.toBeNull();
    const expectedDuration = new Date(res.body.resolvedAt).getTime() - createdAt.getTime();
    expect(res.body.durationMs).toBe(expectedDuration);
    expect(res.body.durationMs).toBeGreaterThanOrEqual(2 * 60 * 60 * 1000);
  });

  test('clears resolvedAt and durationMs when a resolved incident is reopened', async () => {
    const created = await createViaApi(app);
    await patch(created.id, { status: 'resolved' }).expect(200);

    const res = await patch(created.id, { status: 'investigating' }).expect(200);

    expect(res.body.status).toBe('investigating');
    expect(res.body.resolvedAt).toBeNull();
    expect(res.body.durationMs).toBeNull();
  });

  test('records severity and assignment changes in the timeline', async () => {
    const created = await createViaApi(app, { severity: 'SEV3', assignee: 'ana' });

    const res = await patch(created.id, {
      severity: 'SEV1',
      assignee: 'maya',
      author: 'lead',
    }).expect(200);

    expect(res.body.severity).toBe('SEV1');
    expect(res.body.assignee).toBe('maya');
    const entries = res.body.timeline
      .slice(1)
      .map(({ type, message, author }) => ({ type, message, author }));
    expect(entries).toEqual([
      { type: 'severity', message: 'Severity changed from SEV3 to SEV1', author: 'lead' },
      { type: 'assignment', message: 'Reassigned from ana to maya', author: 'lead' },
    ]);
  });

  test('describes assigning and unassigning', async () => {
    const created = await createViaApi(app, { assignee: '' });

    const assigned = await patch(created.id, { assignee: 'ana' }).expect(200);
    expect(assigned.body.timeline.at(-1).message).toBe('Assigned to ana');

    const unassigned = await patch(created.id, { assignee: '' }).expect(200);
    expect(unassigned.body.timeline.at(-1).message).toBe('Unassigned (was ana)');
  });

  test('does not add timeline entries when severity or assignee are unchanged', async () => {
    const created = await createViaApi(app, { severity: 'SEV2', assignee: 'ana' });

    const res = await patch(created.id, {
      severity: 'SEV2',
      assignee: 'ana',
      title: 'New title',
    }).expect(200);

    expect(res.body.title).toBe('New title');
    expect(res.body.timeline).toHaveLength(1);
  });

  test('normalises edited service and tags', async () => {
    const created = await createViaApi(app);

    const res = await patch(created.id, { service: ' Auth ', tags: ['A', 'a', 'B'] }).expect(200);

    expect(res.body.service).toBe('auth');
    expect(res.body.tags).toEqual(['a', 'b']);
  });

  test('rejects a body without any updatable field', async () => {
    const created = await createViaApi(app);
    const res = await patch(created.id, { author: 'ana' }).expect(400);
    expect(res.body.error.details[0].message).toBe('Provide at least one field to update');
  });

  test('returns 404 for an unknown incident', async () => {
    await patch('64b7f0c2a1b2c3d4e5f60718', { title: 'Anything' }).expect(404);
  });
});

describe('POST /api/incidents/:id/notes', () => {
  test('appends a note to the timeline', async () => {
    const created = await createViaApi(app);

    const res = await request(app)
      .post(`/api/incidents/${created.id}/notes`)
      .send({ message: '  Rolled back deploy 42  ', author: 'ana' })
      .expect(201);

    expect(res.body.timeline.at(-1)).toMatchObject({
      type: 'note',
      message: 'Rolled back deploy 42',
      author: 'ana',
    });
  });

  test('uses "anonymous" when no author is given', async () => {
    const created = await createViaApi(app);
    const res = await request(app)
      .post(`/api/incidents/${created.id}/notes`)
      .send({ message: 'Looking into it' })
      .expect(201);
    expect(res.body.timeline.at(-1).author).toBe('anonymous');
  });

  // Regression: an empty author used to reach Mongoose and fail its "required" check with 400.
  test('uses "anonymous" when the author is an empty string', async () => {
    const created = await createViaApi(app);

    const note = await request(app)
      .post(`/api/incidents/${created.id}/notes`)
      .send({ message: 'Checking logs', author: '' })
      .expect(201);
    expect(note.body.timeline.at(-1).author).toBe('anonymous');

    const updated = await patch(created.id, { status: 'investigating', author: '  ' }).expect(200);
    expect(updated.body.timeline.at(-1).author).toBe('anonymous');
  });

  test('rejects an empty note', async () => {
    const created = await createViaApi(app);
    const res = await request(app)
      .post(`/api/incidents/${created.id}/notes`)
      .send({ message: '   ' })
      .expect(400);
    expect(res.body.error.details[0]).toEqual({
      field: 'message',
      message: 'Note cannot be empty',
    });
  });
});

describe('PUT /api/incidents/:id/postmortem', () => {
  const postmortem = {
    rootCause: 'Connection pool exhausted',
    impact: '12% of checkouts failed for 20 minutes',
    resolution: 'Raised pool size and restarted pods',
    actionItems: [{ text: 'Alert on pool saturation' }, { text: 'Load test checkout', done: true }],
    author: 'ana',
  };

  test('is rejected with 409 while the incident is not resolved', async () => {
    const created = await createViaApi(app);

    const res = await request(app)
      .put(`/api/incidents/${created.id}/postmortem`)
      .send(postmortem)
      .expect(409);

    expect(res.body.error.message).toBe('A postmortem can only be written for a resolved incident');
  });

  test('is saved for a resolved incident and recorded in the timeline', async () => {
    const created = await createViaApi(app);
    await patch(created.id, { status: 'resolved' }).expect(200);

    const res = await request(app)
      .put(`/api/incidents/${created.id}/postmortem`)
      .send(postmortem)
      .expect(200);

    expect(res.body.postmortem).toMatchObject({
      rootCause: 'Connection pool exhausted',
      actionItems: [
        { text: 'Alert on pool saturation', done: false },
        { text: 'Load test checkout', done: true },
      ],
    });
    expect(res.body.postmortem.updatedAt).toBeDefined();
    expect(res.body.postmortem).not.toHaveProperty('author');
    expect(res.body.timeline.at(-1)).toMatchObject({
      type: 'postmortem',
      message: 'Postmortem written',
      author: 'ana',
    });

    const updated = await request(app)
      .put(`/api/incidents/${created.id}/postmortem`)
      .send({ ...postmortem, actionItems: [] })
      .expect(200);
    expect(updated.body.postmortem.actionItems).toEqual([]);
    expect(updated.body.timeline.at(-1).message).toBe('Postmortem updated');
  });

  test('validates action items', async () => {
    const created = await createViaApi(app);
    await patch(created.id, { status: 'resolved' }).expect(200);

    const res = await request(app)
      .put(`/api/incidents/${created.id}/postmortem`)
      .send({ actionItems: [{ text: '' }] })
      .expect(400);

    expect(res.body.error.details[0].field).toBe('actionItems.0.text');
  });
});
