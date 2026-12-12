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


  it('bounds incident display text and strips control characters', () => {
    const incident = mapFirestoreIncident({
      id: 'incident-9',
      title: 'T'.repeat(140) + String.fromCharCode(10),
      description: 'D'.repeat(1200) + String.fromCharCode(10),
      'location name': 'L'.repeat(140),
      location: new GeoPoint(17.4, 78.4),
      locationVerified: true,
      city: 'C'.repeat(100),
      pincode: '1'.repeat(20),
      'fire type': 'F'.repeat(100),
      'affected area': 'A'.repeat(200),
      'ai recommendation': 'R'.repeat(1200),
    });
    expect(incident.description).toHaveLength(1000);
    expect(incident.description).not.toContain(String.fromCharCode(10));
    expect(incident.location.street).toHaveLength(120);
    expect(incident.location.city).toHaveLength(80);
    expect(incident.location.pincode).toHaveLength(10);
    expect(incident.affectedArea).toHaveLength(120);
    expect(incident.buildingType).toHaveLength(60);
    expect(incident.aiRecommendation).toHaveLength(1000);
  });

  it('bounds the title fallback when a description is absent', () => {
    const incident = mapFirestoreIncident({ id: 'incident-10', title: 'T'.repeat(140) });
    expect(incident.description).toHaveLength(120);
  });

  it('rejects malformed incident document IDs and future incident timestamps', () => {
    const incident = mapFirestoreIncident({
      id: 'incidents/child',
      'incident date': new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    expect(incident.id).toBe('');
    expect(incident.timestamp).toBe('—');
    expect(incident.reportedAt).toBe('Unknown');
  });

  it('does not treat a contained incident as resolved', () => {
    const incident = mapFirestoreIncident({ id: 'incident-8', status: 'contained' });
    expect(incident.status).not.toBe('resolved');
    expect(incident.statusVerified).toBe(false);
  });
});
