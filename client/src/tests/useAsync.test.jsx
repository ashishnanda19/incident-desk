import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { useAsync } from '../hooks/useAsync';

describe('useAsync', () => {
  test('ignores a cancelled request that still resolves', async () => {
    let resolveFirst;
    // Neither loader watches the signal, so the hook has to discard the stale result itself.
    const loadFirst = () => new Promise((resolve) => (resolveFirst = resolve));
    const loadSecond = () => new Promise(() => {});

    const { result, rerender } = renderHook(({ load }) => useAsync(load), {
      initialProps: { load: loadFirst },
    });
    rerender({ load: loadSecond });
    await act(async () => resolveFirst('stale'));

    expect(result.current.data).toBeUndefined();
    expect(result.current.loading).toBe(true);
  });
});
