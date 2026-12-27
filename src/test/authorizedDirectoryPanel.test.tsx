import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AuthorizedDirectoryPanel } from '@/components/dashboard/AuthorizedDirectoryPanel';

describe('AuthorizedDirectoryPanel', () => {
  it('shows explicit loading, empty, stale and unavailable states', () => {
    const { rerender } = render(<AuthorizedDirectoryPanel title="Stations" state="loading" />);
    expect(screen.getByRole('status').textContent).toMatch(/Loading authorized directory/i);
    rerender(<AuthorizedDirectoryPanel title="Stations" state="empty" />);
    expect(screen.getByRole('status').textContent).toMatch(/No directory records/i);
    rerender(<AuthorizedDirectoryPanel title="Stations" state="stale" />);
    expect(screen.getByRole('status').textContent).toMatch(/may be stale/i);
    rerender(<AuthorizedDirectoryPanel title="Stations" state="error" />);
    expect(screen.getByRole('alert').textContent).toMatch(/No cached operational data/i);
  });

  it('renders only the supplied minimal children and qualifies observation time', () => {
    render(<AuthorizedDirectoryPanel title="Vehicles" state="available" updatedAt="2026-12-27T10:00:00.000Z"><p>Engine summary</p></AuthorizedDirectoryPanel>);
    expect(screen.getByText('Engine summary')).toBeTruthy();
    expect(screen.getByText(/does not independently verify source freshness/i)).toBeTruthy();
  });
});
