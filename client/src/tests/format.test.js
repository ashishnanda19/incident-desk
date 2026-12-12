import { describe, expect, test } from 'vitest';
import { formatDayLabel, formatDuration } from '../lib/format';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

describe('formatDuration', () => {
  test.each([
    [null, '-'],
    [30 * 1000, '< 1m'],
    [45 * MINUTE, '45m'],
    [2 * HOUR, '2h'],
    [2 * HOUR + 15 * MINUTE, '2h 15m'],
    [26 * HOUR, '1d 2h'],
    [48 * HOUR, '2d'],
  ])('formats %s as %s', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected);
  });
});

describe('formatDayLabel', () => {
  test('includes the UTC day of the month', () => {
    expect(formatDayLabel('2026-12-10')).toMatch(/10$/);
  });
});
