import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { useIncidentsMock } = vi.hoisted(() => ({ useIncidentsMock: vi.fn() }));
vi.mock('@/hooks/useIncidents', () => ({ useIncidents: useIncidentsMock }));

import { ConnectionStatusBanner } from '@/components/dashboard/ConnectionStatusBanner';

describe('ConnectionStatusBanner', () => {
  it('exposes a named, non-submit retry control for recoverable offline states', () => {
    const reload = vi.fn();
    useIncidentsMock.mockReturnValue({
      status: 'error',
      stale: false,
      error: 'Network unavailable',
      reload,
    });

    render(<ConnectionStatusBanner />);
    const retry = screen.getByRole('button', { name: 'Retry data connection' });
    expect(retry).toHaveAttribute('type', 'button');
    fireEvent.click(retry);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not offer retry when the trusted incident adapter is unavailable', () => {
    useIncidentsMock.mockReturnValue({
      status: 'error',
      stale: false,
      error: 'Incident feed unavailable',
      reload: vi.fn(),
    });

    render(<ConnectionStatusBanner />);
    expect(screen.queryByRole('button', { name: 'Retry data connection' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('no incident request is sent');
  });
});
