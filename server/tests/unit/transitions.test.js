const { allowedNextStatuses, canTransition } = require('../../src/lib/transitions');

describe('status transitions', () => {
  test.each([
    ['open', 'investigating'],
    ['open', 'mitigated'],
    ['open', 'resolved'],
    ['investigating', 'mitigated'],
    ['investigating', 'resolved'],
    ['mitigated', 'investigating'],
    ['mitigated', 'resolved'],
    ['resolved', 'investigating'],
  ])('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  test.each([
    ['open', 'open'],
    ['investigating', 'open'],
    ['mitigated', 'open'],
    ['resolved', 'open'],
    ['resolved', 'mitigated'],
    ['resolved', 'resolved'],
  ])('rejects %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  test('returns an empty list for an unknown status', () => {
    expect(allowedNextStatuses('archived')).toEqual([]);
    expect(canTransition('archived', 'open')).toBe(false);
  });

  test('lists the allowed next statuses', () => {
    expect(allowedNextStatuses('resolved')).toEqual(['investigating']);
  });
});
