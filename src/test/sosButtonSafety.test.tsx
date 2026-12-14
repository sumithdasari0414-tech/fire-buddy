import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SosEmergencyButton } from '@/components/dashboard/SosEmergencyButton';

describe('SOS activation safety boundary', () => {
  it('renders only a disabled notice and exposes no activation control', () => {
    render(<SosEmergencyButton />);

    expect(screen.getByRole('note', { name: 'SOS activation unavailable' })).toBeTruthy();
    expect(screen.getByText('SOS ACTIVATION DISABLED IN DEMO')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
