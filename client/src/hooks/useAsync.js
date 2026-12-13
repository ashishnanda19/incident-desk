import { useCallback, useEffect, useState } from 'react';

/**
 * Runs an async loader and tracks its result. `load` must be wrapped in useCallback:
 * whenever it changes (for example because a filter changed) the data is fetched again
 * and the previous request is cancelled.
 *
 * The stored result remembers which request produced it. If that is not the current
 * request, we are still loading. Old data stays visible meanwhile, so the page does not flash.
 */
export function useAsync(load) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ load: null, attempt: -1, data: undefined, error: null });

  useEffect(() => {
    const controller = new AbortController();

    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setResult({ load, attempt, data, error: null });
        }
      },
      (error) => {
        if (!controller.signal.aborted) {
          setResult((previous) => ({ load, attempt, data: previous.data, error }));
        }
      },
    );

    return () => controller.abort();
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  const setData = useCallback((data) => setResult((previous) => ({ ...previous, data })), []);

  const isCurrent = result.load === load && result.attempt === attempt;

  return {
    data: result.data,
    error: isCurrent ? result.error : null,
    loading: !isCurrent,
    reload,
    setData,
  };
}
