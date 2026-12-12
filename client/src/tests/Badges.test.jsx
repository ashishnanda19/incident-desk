import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { SeverityBadge, StatusBadge } from '../components/Badges';

describe('StatusBadge', () => {
  test.each([
    ['open', 'Open'],
    ['investigating', 'Investigating'],
    ['mitigated', 'Mitigated'],
    ['resolved', 'Resolved'],
  ])('renders the %s status with a readable label and its colour class', (status, label) => {
    render(<StatusBadge status={status} />);
    const badge = screen.getByText(label);
    expect(badge).toHaveClass('status', `status-${status}`);
  });
});

describe('SeverityBadge', () => {
  test('shows the severity code and explains it in the title', () => {
    render(<SeverityBadge severity="SEV1" />);
    const badge = screen.getByText('SEV1');
    expect(badge).toHaveClass('badge-sev1');
    expect(badge).toHaveAttribute('title', 'SEV1: Critical');
  });
});
