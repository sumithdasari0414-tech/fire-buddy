import { describe, expect, it } from 'vitest';
import { toPublicIncidentSummary } from '../../functions/src/incidentSummary';

describe('toPublicIncidentSummary', () => {
  it('returns only the bounded operational summary fields', () => {
    expect(toPublicIncidentSummary('incident-1', {
      title: 'Warehouse fire',
      city: 'Pune',
      severity: 'high',
      status: 'en_route',
      'incident date': '2026-12-11T10:00:00.000Z',
      description: 'private narrative',
      address: 'private street address',
      callerPhone: '+100000000',
      latitude: 18.5,
      longitude: 73.8,
      organizationId: 'org-1',
      stationId: 'station-1',
      injuries: 3,
    })).toEqual({
      id: 'incident-1',
      title: 'Warehouse fire',
      city: 'Pune',
      severity: 'high',
      status: 'en_route',
      incidentDate: '2026-12-11T10:00:00.000Z',
    });
  });

  it('prefers the canonical responseStatus and supports the new lifecycle states', () => {
    expect(toPublicIncidentSummary('incident-canonical', {
      status: 'reported',
      responseStatus: 'responders_notified',
    })).toEqual({ id: 'incident-canonical', status: 'responders_notified' });
    expect(toPublicIncidentSummary('incident-contained', {
      responseStatus: 'contained',
    })).toEqual({ id: 'incident-contained', status: 'contained' });
  });

  it('omits unknown provenance values and malformed or oversized text', () => {
    expect(toPublicIncidentSummary('incident-2', {
      title: 'x'.repeat(121),
      city: 'Example',
      severity: 'unrated',
      status: 'closed',
      'incident date': 'not-a-date',
    })).toEqual({ id: 'incident-2', city: 'Example', status: 'closed' });
  });

  it('omits an incident date when a timestamp adapter throws or returns an invalid date', () => {
    expect(toPublicIncidentSummary('incident-bad-date', {
      'incident date': { toDate: () => { throw new Error('malformed timestamp'); } },
    })).toEqual({ id: 'incident-bad-date' });
    expect(toPublicIncidentSummary('incident-invalid-date', {
      'incident date': { toDate: () => new Date(Number.NaN) },
    })).toEqual({ id: 'incident-invalid-date' });
  });

  it('accepts a Firestore-like timestamp and rejects oversized city labels', () => {
    const date = new Date('2026-12-11T00:00:00.000Z');
    expect(toPublicIncidentSummary('incident-3', {
      city: 'x'.repeat(81),
      'created at': { toDate: () => date },
    })).toEqual({ id: 'incident-3', incidentDate: date.toISOString() });
  });
});
