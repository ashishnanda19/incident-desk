const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// Error thrown for any failed request. `details` holds server field errors, if any.
export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function toQueryString(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    // A cancelled request is not a failure, so let callers ignore it.
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server. Check that the API is running.', 0);
  }

  if (response.status === 204) return null;

  const data = await response.json().catch((err) => {
    // Cancelled while the body was downloading: that must not look like an empty success.
    if (err.name === 'AbortError') throw err;
    return null;
  });
  if (!response.ok) {
    throw new ApiError(
      data?.error?.message || `Request failed with status ${response.status}`,
      response.status,
      data?.error?.details,
    );
  }
  return data;
}

export const api = {
  listIncidents: (params, signal) => request(`/incidents${toQueryString(params)}`, { signal }),
  getIncident: (id, signal) => request(`/incidents/${id}`, { signal }),
  createIncident: (incident) => request('/incidents', { method: 'POST', body: incident }),
  updateIncident: (id, changes) => request(`/incidents/${id}`, { method: 'PATCH', body: changes }),
  addNote: (id, note) => request(`/incidents/${id}/notes`, { method: 'POST', body: note }),
  savePostmortem: (id, postmortem) =>
    request(`/incidents/${id}/postmortem`, { method: 'PUT', body: postmortem }),
  deleteIncident: (id) => request(`/incidents/${id}`, { method: 'DELETE' }),
  getStats: (signal) => request('/stats', { signal }),
};
