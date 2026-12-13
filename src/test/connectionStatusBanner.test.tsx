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
      error: 'Incident feed unavailable',
      reload,
    });

    render(<ConnectionStatusBanner />);
    const retry = screen.getByRole('button', { name: 'Retry data connection' });
    expect(retry).toHaveAttribute('type', 'button');
    fireEvent.click(retry);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not offer retry when Firebase is not configured', () => {
    useIncidentsMock.mockReturnValue({
      status: 'error',
      stale: false,
      error: 'Firebase is not configured',
      reload: vi.fn(),
    });

    render(<ConnectionStatusBanner />);
    expect(screen.queryByRole('button', { name: 'Retry data connection' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('no backend connection is attempted');
  });
});
