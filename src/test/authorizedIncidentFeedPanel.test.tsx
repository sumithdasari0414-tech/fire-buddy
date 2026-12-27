import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AuthorizedIncidentFeedPanel } from '@/components/dashboard/AuthorizedIncidentFeedPanel';

const { reload, loadMore } = vi.hoisted(() => ({ reload: vi.fn(), loadMore: vi.fn() }));
vi.mock('@/hooks/useAuthorizedIncidentFeed', () => ({
  useAuthorizedIncidentFeed: () => ({
    items: [{ id: 'inc-1', title: 'Warehouse report', city: 'Hyderabad', status: 'reported', severity: 'medium', incidentDate: '2026-12-27T10:00:00.000Z' }],
    status: 'available', error: null, nextCursor: null, observedAt: '2026-12-27T10:00:00.000Z',
    hasMore: false, loadingMore: false, reload, loadMore,
  }),
}));

describe('AuthorizedIncidentFeedPanel', () => {
  it('shows only the minimal read projection and has no operational controls', () => {
    render(<AuthorizedIncidentFeedPanel />);
    expect(screen.getByText('inc-1')).toBeTruthy();
    expect(screen.getByText('Warehouse report')).toBeTruthy();
    expect(screen.getByText(/no assignment or dispatch actions/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /dispatch|assign|resolve/i })).toBeNull();
  });

  it('allows refreshing the read-only feed', () => {
    render(<AuthorizedIncidentFeedPanel />);
    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    expect(reload).toHaveBeenCalled();
  });
});
