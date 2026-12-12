const { fillDays, startOfWindow, toDayKey } = require('../../src/lib/dates');

describe('dates helpers', () => {
  const now = new Date('2026-12-12T15:30:00Z');

  test('toDayKey formats a UTC day', () => {
    expect(toDayKey(new Date('2026-01-05T23:59:59Z'))).toBe('2026-01-05');
  });

  test('startOfWindow returns midnight UTC of the first day', () => {
    expect(startOfWindow(7, now).toISOString()).toBe('2026-12-06T00:00:00.000Z');
  });

  test('fillDays returns one entry per day, oldest first, with zeros for gaps', () => {
    const rows = [
      { _id: '2026-12-06', count: 2 },
      { _id: '2026-12-12', count: 5 },
    ];

    expect(fillDays(rows, 7, now)).toEqual([
      { date: '2026-12-06', count: 2 },
      { date: '2026-12-07', count: 0 },
      { date: '2026-12-08', count: 0 },
      { date: '2026-12-09', count: 0 },
      { date: '2026-12-10', count: 0 },
      { date: '2026-12-11', count: 0 },
      { date: '2026-12-12', count: 5 },
    ]);
  });

  test('fillDays ignores rows outside the window', () => {
    const result = fillDays([{ _id: '2026-11-01', count: 9 }], 3, now);
    expect(result.every((day) => day.count === 0)).toBe(true);
  });

  test('fillDays crosses month boundaries', () => {
    const result = fillDays([], 3, new Date('2026-03-01T01:00:00Z'));
    expect(result.map((day) => day.date)).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
  });
});
