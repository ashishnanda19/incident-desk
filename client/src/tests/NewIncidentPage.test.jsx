import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import NewIncidentPage from '../pages/NewIncidentPage';
import { AuthorProvider } from '../context/AuthorContext';

function renderPage() {
  return render(
    <AuthorProvider>
      <MemoryRouter initialEntries={['/incidents/new']}>
        <Routes>
          <Route path="/incidents/new" element={<NewIncidentPage />} />
          <Route path="/incidents/:id" element={<p>Detail page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthorProvider>,
  );
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function fillValidForm(user) {
  await user.type(screen.getByLabelText('Title'), '  Checkout returns 500 ');
  await user.type(screen.getByLabelText('Service'), 'Payments-API');
  await user.type(screen.getByLabelText('Reporter'), 'ana');
  await user.type(screen.getByLabelText('Tags'), 'DB, db, deploy');
}

describe('NewIncidentPage', () => {
  test('shows inline errors and does not call the API when required fields are missing', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText('Title'), 'ab');
    await user.click(screen.getByRole('button', { name: 'Report incident' }));

    expect(screen.getByText('Title must be at least 3 characters')).toBeInTheDocument();
    expect(screen.getByText('Service is required')).toBeInTheDocument();
    expect(screen.getByText('Reporter is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('clears a field error once the user edits that field', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Report incident' }));
    expect(screen.getByText('Service is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Service'), 'auth');
    expect(screen.queryByText('Service is required')).not.toBeInTheDocument();
  });

  test('pre-fills the reporter with the name from the header', () => {
    localStorage.setItem('incident-desk:author', 'maya');
    renderPage();
    expect(screen.getByLabelText('Reporter')).toHaveValue('maya');
  });

  test('sends normalised values and opens the new incident on success', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse(201, { id: 'abc123' }));
    const user = userEvent.setup();
    renderPage();

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Report incident' }));

    expect(await screen.findByText('Detail page')).toBeInTheDocument();
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/incidents');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({
      title: 'Checkout returns 500',
      description: '',
      service: 'Payments-API',
      severity: 'SEV3',
      assignee: '',
      reporter: 'ana',
      tags: ['db', 'deploy'],
    });
  });

  test('shows server validation errors next to the matching field', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(400, {
        error: {
          message: 'Validation failed',
          details: [{ field: 'service', message: 'Service must be at most 60 characters' }],
        },
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Report incident' }));

    expect(await screen.findByText('Validation failed')).toBeInTheDocument();
    expect(screen.getByText('Service must be at most 60 characters')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Report incident' })).toBeEnabled();
  });

  test('shows a friendly message when the server cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const user = userEvent.setup();
    renderPage();

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Report incident' }));

    expect(
      await screen.findByText('Cannot reach the server. Check that the API is running.'),
    ).toBeInTheDocument();
  });
});
