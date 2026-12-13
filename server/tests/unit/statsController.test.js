const Incident = require('../../src/models/Incident');
const { getStats } = require('../../src/controllers/statsController');

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('getStats', () => {
  test('keeps one 7-day window when the queries run past midnight UTC', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-13T23:59:59.999Z') });
    jest.spyOn(Incident, 'aggregate').mockImplementation(async (pipeline) => {
      jest.setSystemTime(new Date('2026-12-14T00:00:00.001Z'));
      // Only the per-day pipeline filters on createdAt. Its row is for the oldest day.
      return pipeline[0].$match?.createdAt ? [{ _id: '2026-12-07', count: 2 }] : [];
    });
    const res = { json: jest.fn() };

    await getStats({}, res);

    const [{ openedLast7Days }] = res.json.mock.calls[0];
    expect(openedLast7Days[0]).toEqual({ date: '2026-12-07', count: 2 });
    expect(openedLast7Days[6].date).toBe('2026-12-13');
  });
});
