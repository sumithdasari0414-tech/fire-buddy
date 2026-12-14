import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Incident } from '@/data/mockData';

const mocks = vi.hoisted(() => ({
  sampleIncident: {
    id: 'DEMO-INCIDENT-PRIVACY',
    severity: 'high',
    status: 'unverified',
    locationVerified: false,
    location: {
      lat: 17.385,
      lng: 78.4867,
      street: 'Synthetic Street',
      city: 'Demo City',
      pincode: '000000',
    },
    description: 'Synthetic incident used for a privacy regression test.',
    timestamp: '2026-12-11T10:00:00.000Z',
    reportedAt: 'Demo timestamp',
    buildingType: 'Demo building',
    affectedArea: 'Demo area',
    humansDetected: 0,
    detectionSource: 'simulation',
    aiRecommendation: 'Not applicable',
    spreadPrediction: 'unknown',
    falseAlarmScore: null,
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

import { IncidentHistoryPanel } from '@/components/dashboard/IncidentHistoryPanel';

describe('incident history location privacy', () => {
  it('withholds street-level details when coordinate provenance is unverified', () => {
    render(<IncidentHistoryPanel />);

    expect(screen.getByText('Location unverified')).toBeTruthy();
    expect(screen.queryByText('Synthetic Street')).toBeNull();
  });
});
