import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import PostmortemEditor from '../components/incident/PostmortemEditor';

const baseIncident = { id: '1', status: 'open', postmortem: null };

describe('PostmortemEditor', () => {
  test('is not available before the incident is resolved', () => {
    render(<PostmortemEditor incident={baseIncident} onSave={vi.fn()} />);

    expect(screen.getByText(/can be written once the incident is resolved/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Root cause')).not.toBeInTheDocument();
  });

  test('is read-only for a reopened incident that already has a postmortem', () => {
    const incident = {
      ...baseIncident,
      status: 'investigating',
      postmortem: {
        rootCause: 'Pool exhausted',
        impact: '',
        resolution: '',
        actionItems: [],
        updatedAt: '2026-12-10T10:00:00Z',
      },
    };
    render(<PostmortemEditor incident={incident} onSave={vi.fn()} />);

    expect(screen.getByLabelText('Root cause')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save postmortem' })).not.toBeInTheDocument();
  });

  test('saves text fields and action items for a resolved incident', async () => {
    const onSave = vi.fn().mockResolvedValue({});
    const user = userEvent.setup();
    render(<PostmortemEditor incident={{ ...baseIncident, status: 'resolved' }} onSave={onSave} />);

    await user.type(screen.getByLabelText('Root cause'), 'Connection pool exhausted');
    await user.type(screen.getByLabelText('New action item'), 'Alert on pool saturation{Enter}');
    await user.click(screen.getByLabelText('Mark "Alert on pool saturation" as done'));
    await user.click(screen.getByRole('button', { name: 'Save postmortem' }));

    expect(onSave).toHaveBeenCalledWith({
      rootCause: 'Connection pool exhausted',
      impact: '',
      resolution: '',
      actionItems: [{ text: 'Alert on pool saturation', done: true }],
    });
  });
});
