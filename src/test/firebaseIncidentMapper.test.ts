import { describe, expect, it } from 'vitest';
import { GeoPoint } from 'firebase/firestore';
import { mapFirestoreIncident } from '../integrations/firebase/incidents';

describe('Firestore incident mapper provenance and impact handling', () => {
  it('does not expose coordinates unless the source explicitly verifies the location', () => {
    const incident = mapFirestoreIncident({
      id: 'incident-1',
      location: new GeoPoint(17.4, 78.4),
      city: 'Hyderabad',
    });
    expect(incident.locationVerified).toBe(false);
    expect(Number.isNaN(incident.location.lat)).toBe(true);
    expect(Number.isNaN(incident.location.lng)).toBe(true);
    expect(incident.location.street).toBe('Location unverified');
  });

  it('accepts valid coordinates only with explicit location provenance', () => {
    const incident = mapFirestoreIncident({
      id: 'incident-2',
      location: new GeoPoint(17.4, 78.4),
      locationVerified: true,
      'location name': 'Test location',
      city: 'Hyderabad',
    });
    expect(incident.locationVerified).toBe(true);
    expect(incident.location.lat).toBe(17.4);
    expect(incident.location.lng).toBe(78.4);
  });

  it('rejects the null-island coordinate even when marked verified', () => {
    const incident = mapFirestoreIncident({
      id: 'incident-3',
      location: new GeoPoint(0, 0),
      locationVerified: true,
    });
    expect(incident.locationVerified).toBe(false);
  });

  it('does not convert missing or malformed impact counts into zero', () => {
    const missing = mapFirestoreIncident({ id: 'incident-4', injuries: 0 });
    expect(missing.humansDetected).toBeNull();
    const malformed = mapFirestoreIncident({ id: 'incident-5', injuries: -1, deaths: 2 });
    expect(malformed.humansDetected).toBeNull();
    const verifiedCounts = mapFirestoreIncident({ id: 'incident-6', injuries: 2, deaths: 1 });
    expect(verifiedCounts.humansDetected).toBe(3);
  });

  it('marks unrecognized severity and lifecycle values as unverified', () => {
    const incident = mapFirestoreIncident({
      id: 'incident-7',
      severity: 'catastrophic-unknown',
      status: 'some-new-provider-status',
    });
    expect(incident.severityVerified).toBe(false);
    expect(incident.statusVerified).toBe(false);
  });

  it('does not treat a contained incident as resolved', () => {
    const incident = mapFirestoreIncident({ id: 'incident-8', status: 'contained' });
    expect(incident.status).not.toBe('resolved');
    expect(incident.statusVerified).toBe(false);
  });
});
