import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SosEmergencyButton } from '@/components/dashboard/SosEmergencyButton';

describe('citizen SOS intake safety boundary', () => {
  it('shows an explicit report form and does not claim dispatch or broadcast', () => {
    render(<SosEmergencyButton />);

    fireEvent.click(screen.getByRole('button', { name: 'SOS REPORT' }));

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Submit emergency report' })).toBeTruthy();
    expect(screen.getByText(/does not contact emergency services, dispatch responders, or guarantee a response/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Submit report' })).toBeTruthy();
  });

  it('does not submit until the citizen explicitly confirms', () => {
    render(<SosEmergencyButton />);

    fireEvent.click(screen.getByRole('button', { name: 'SOS REPORT' }));

    expect(screen.getByRole('button', { name: 'Submit report' })).toBeTruthy();
    expect(screen.queryByText(/Backend persistence confirmed/)).toBeNull();
  });
});
