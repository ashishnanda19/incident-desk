import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import StatusActions from '../components/StatusActions';

function buttonNames() {
  return screen.getAllByRole('button').map((button) => button.textContent);
}

describe('StatusActions', () => {
  test('offers every next step for an open incident', () => {
    render(<StatusActions status="open" onChange={() => {}} />);
    expect(buttonNames()).toEqual(['Start investigating', 'Mark mitigated', 'Resolve']);
  });

  test('does not offer going back to open', () => {
    render(<StatusActions status="investigating" onChange={() => {}} />);
    expect(buttonNames()).toEqual(['Mark mitigated', 'Resolve']);
  });

  test('lets a mitigated incident go back to investigating', () => {
    render(<StatusActions status="mitigated" onChange={() => {}} />);
    expect(buttonNames()).toEqual(['Start investigating', 'Resolve']);
  });

  test('only offers reopening a resolved incident', () => {
    render(<StatusActions status="resolved" onChange={() => {}} />);
    expect(buttonNames()).toEqual(['Reopen']);
  });

  test('calls onChange with the next status when clicked', async () => {
    const onChange = vi.fn();
    render(<StatusActions status="resolved" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Reopen' }));

    expect(onChange).toHaveBeenCalledWith('investigating');
  });

  test('disables the buttons while a change is in progress', () => {
    render(<StatusActions status="open" onChange={() => {}} disabled />);
    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
  });
});
