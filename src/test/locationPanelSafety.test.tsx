import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Incident } from '@/data/mockData';

const mocks = vi.hoisted(() => ({
  sampleIncident: {
    id: 'DEMO-INCIDENT-01',
    severity: 'high',
    locationVerified: false,
    location: {
      lat: 17.385,
      lng: 78.4867,
      street: 'Synthetic Street',
      city: 'Hyderabad',
      pincode: '500001',
    },
    buildingType: 'Residential',
    affectedArea: 'Demo area',
    humansDetected: 2,
    detectionSource: 'simulation',
    reportedAt: 'Demo timestamp',
    timestamp: '2026-12-11 10:00:00',
    aiRecommendation: 'Synthetic recommendation',
  },
}));

vi.mock('@/hooks/useIncidents', () => ({
  useIncidents: () => ({
    incidents: [mocks.sampleIncident as unknown as Incident],
    loading: false,
    error: null,
    reload: vi.fn(),
  }),
}));

import { LocationPanel } from '@/components/dashboard/LocationPanel';

describe('location panel demo safety', () => {
  it('withholds unverified coordinates and map actions', () => {
    render(<LocationPanel />);

    expect(screen.getByText('Location not verified')).toBeTruthy();
    expect(screen.getAllByText('UNVERIFIED')).toHaveLength(2);
    expect(screen.queryByRole('link', { name: /OPEN MAP PREVIEW/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /COPY SAMPLE COORDINATES/i })).toBeNull();
  });

  it('does not display fabricated delivery or connection statuses', () => {
    render(<LocationPanel />);

    expect(screen.getByText('No emergency communications connected')).toBeTruthy();
    expect(screen.getByText(/No radio, SMS, email, WhatsApp, telephone, station, or responder notification has been sent/i)).toBeTruthy();
    expect(screen.queryByText('Sent')).toBeNull();
    expect(screen.queryByText('Delivered')).toBeNull();
    expect(screen.queryByText('Connected')).toBeNull();
  });
});
