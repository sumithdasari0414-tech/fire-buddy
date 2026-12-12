import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/firebase/client', () => ({ db: {}, isFirebaseConfigured: false }));
import { LifecycleControls } from '@/components/dashboard/LifecycleControls';

describe('non-operational incident lifecycle display', () => {
  it('renders lifecycle state as read-only and exposes no mutation control', () => {
    render(<LifecycleControls incidentId="synthetic-incident-001" status="verified" statusVerified />);

    expect(screen.getByRole('region', { name: 'Read-only incident lifecycle' })).toBeInTheDocument();
    expect(screen.getByText('verified', { exact: true })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('note')).toHaveTextContent(
      'Lifecycle updates are disabled in this non-operational demonstration.',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Mark /)).not.toBeInTheDocument();
  });

  it('renders a final lifecycle state without suggesting a further action', () => {
    render(<LifecycleControls incidentId="synthetic-incident-002" status="resolved" statusVerified />);

    expect(screen.getByText('resolved', { exact: true })).toHaveAttribute('aria-current', 'step');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('does not mark the compatibility fallback as a verified current lifecycle step', () => {
    render(<LifecycleControls incidentId="synthetic-incident-003" status="unverified" statusVerified={false} />);

    expect(screen.getByRole('region', { name: 'Read-only incident lifecycle' })).toBeInTheDocument();
    expect(screen.getByLabelText('Lifecycle status unverified')).toBeInTheDocument();
    expect(screen.getByText(/no current step is asserted/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Current lifecycle status: unverified')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
