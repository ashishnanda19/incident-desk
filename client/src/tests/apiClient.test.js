import { describe, expect, test, vi } from 'vitest';
import { ApiError, api } from '../api/client';

function mockFetch(status, body) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

describe('api client', () => {
  test('builds the query string and skips empty values', async () => {
    const fetchSpy = mockFetch(200, { data: [], meta: {} });

    await api.listIncidents({
      status: 'open',
      severity: '',
      q: 'db',
      page: 2,
      assignee: undefined,
    });

    expect(fetchSpy.mock.calls[0][0]).toBe('/api/incidents?status=open&q=db&page=2');
  });

  test('throws an ApiError with the server message, status and details', async () => {
    mockFetch(409, { error: { message: 'Cannot change status from resolved to open' } });

    const error = await api.updateIncident('1', { status: 'open' }).catch((err) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.message).toBe('Cannot change status from resolved to open');
    expect(error.details).toEqual([]);
  });

  test('rejects with AbortError when cancelled while the body is downloading', async () => {
    const response = new Response('{}', { status: 200 });
    vi.spyOn(response, 'json').mockRejectedValue(new DOMException('Aborted', 'AbortError'));
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);

    await expect(api.getStats()).rejects.toMatchObject({ name: 'AbortError' });
  });

  test('falls back to a generic message when the error body is not JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Bad gateway', { status: 502 }));

    await expect(api.getStats()).rejects.toThrow('Request failed with status 502');
  });

  test('returns null for 204 No Content', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
    await expect(api.deleteIncident('1')).resolves.toBeNull();
  });

  test('re-throws aborted requests unchanged so callers can ignore them', async () => {
    const abortError = new DOMException('Aborted', 'AbortError');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(abortError);

    await expect(api.getStats()).rejects.toBe(abortError);
  });
});
