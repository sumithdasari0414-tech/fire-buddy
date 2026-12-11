import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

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
    const watchPosition = vi.fn();
    const originalGeolocation = Object.getOwnPropertyDescriptor(navigator, 'geolocation');
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition },
    });

    try {
      render(<DeviceGpsShare vehicleId="synthetic-vehicle" callsign="DEMO-01" />);

      expect(screen.getByText('Device GPS sharing is unavailable')).toBeTruthy();
      expect(screen.queryByRole('button')).toBeNull();
      expect(watchPosition).not.toHaveBeenCalled();
    } finally {
      if (originalGeolocation) {
        Object.defineProperty(navigator, 'geolocation', originalGeolocation);
      } else {
        Reflect.deleteProperty(navigator, 'geolocation');
      }
    }
  });

  it('does not simulate incoming calls or fabricate caller traces', () => {
    render(<TollFreeCenter />);

    expect(screen.getByText('Call handling is unavailable')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/^(SIMULATE INCOMING CALL|SIMULATED INCOMING CALL|TRACING \\d+%|CONNECTED)$/i)).toBeNull();
  });
});
