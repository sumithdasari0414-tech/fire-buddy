import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const geolocation = vi.hoisted(() => ({
  watchPosition: vi.fn(),
  getCurrentPosition: vi.fn(),
}));

vi.mock('@/components/dashboard/DemoFeatureUnavailable', () => ({
  DemoFeatureUnavailable: ({ title, description }: { title: string; description: string }) => (
    <section role="status">
      <h2>{title}</h2>
      <p>{description}</p>
    </section>
  ),
}));

import { DeviceGpsShare } from '@/components/dashboard/DeviceGpsShare';
import { TollFreeCenter } from '@/components/dashboard/TollFreeCenter';

describe('device GPS and call-handling safety boundaries', () => {
  it('does not request or transmit device GPS coordinates', () => {
    render(<DeviceGpsShare vehicleId="synthetic-vehicle" callsign="DEMO-01" />);

    expect(screen.getByText('Device GPS sharing is unavailable')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(geolocation.watchPosition).not.toHaveBeenCalled();
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
  });

  it('does not simulate incoming calls or fabricate caller traces', () => {
    render(<TollFreeCenter />);

    expect(screen.getByText('Call handling is unavailable')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/SIMULATE INCOMING CALL|TRACING|CONNECTED/i)).toBeNull();
  });
});
