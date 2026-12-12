const escapeRegex = require('../../src/lib/escapeRegex');

describe('escapeRegex', () => {
  test('escapes every regex special character', () => {
    expect(escapeRegex('a.b*c+d?e^f$g{h}i(j)k|l[m]n\\o')).toBe(
      'a\\.b\\*c\\+d\\?e\\^f\\$g\\{h\\}i\\(j\\)k\\|l\\[m\\]n\\\\o',
    );
  });

  test('leaves plain text unchanged', () => {
    expect(escapeRegex('payment api')).toBe('payment api');
  });

  test('produces a pattern that matches the input literally', () => {
    const input = 'c++ (v2) [beta]';
    expect(new RegExp(escapeRegex(input)).test(`error in ${input} build`)).toBe(true);
    expect(new RegExp(escapeRegex('a.c')).test('abc')).toBe(false);
  });
});
