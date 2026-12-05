import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import StatusTimeline from '../components/StatusTimeline';

describe('StatusTimeline', () => {
  it('renders all five lifecycle stages', () => {
    render(<StatusTimeline timeline={[]} currentStatus="submitted" />);
    ['Submitted', 'Classified', 'Assigned', 'In Progress', 'Resolved'].forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  it('marks stages up to and including the current status as reached', () => {
    render(<StatusTimeline timeline={[]} currentStatus="assigned" />);
    // Reached stages (submitted, classified, assigned) show a checkmark;
    // not-yet-reached stages (in_progress, resolved) show their step number.
    const checks = screen.getAllByText('✓');
    expect(checks).toHaveLength(3);
  });

  it('shows the date for stages that have a timeline entry', () => {
    const timeline = [{ status: 'submitted', at: '2026-01-15T00:00:00.000Z' }];
    render(<StatusTimeline timeline={timeline} currentStatus="submitted" />);
    expect(screen.getByText(new Date('2026-01-15').toLocaleDateString())).toBeInTheDocument();
  });
});
