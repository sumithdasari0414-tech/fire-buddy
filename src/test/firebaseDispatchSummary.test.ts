import { describe, expect, it } from 'vitest';
import { toPublicDispatchSummary } from '../../functions/src/dispatchSummary';

describe('public dispatch summary projection', () => {
  it('returns only ID, recognized status and a normalized timestamp', () => {
    expect(toPublicDispatchSummary('dispatch-1', {
      status: 'en_route',
      'created at': '2026-12-12T10:00:00.000Z',
      responderUid: 'private-user',
      vehicleId: 'vehicle-private',
      route: ['private-route'],
      latitude: 17.4,
      longitude: 78.4,
      callerPhone: '+910000000000',
      incidentDescription: 'private narrative',
      organizationId: 'org-1',
      stationId: 'station-1',
    })).toEqual({
      id: 'dispatch-1',
      status: 'en_route',
      createdAt: '2026-12-12T10:00:00.000Z',
    });
  });

  it('maps unknown statuses to unknown rather than guessing a lifecycle state', () => {
    expect(toPublicDispatchSummary('dispatch-2', { status: 'responding' }))
      .toEqual({ id: 'dispatch-2', status: 'unknown' });
  });

  it('omits malformed and missing timestamps', () => {
    expect(toPublicDispatchSummary('dispatch-3', { status: 'pending', createdAt: 'not-a-date' }))
      .toEqual({ id: 'dispatch-3', status: 'pending' });
    expect(toPublicDispatchSummary('dispatch-4', {}))
      .toEqual({ id: 'dispatch-4', status: 'unknown' });
  });

  it('omits createdAt when a timestamp adapter throws or returns an invalid date', () => {
    expect(toPublicDispatchSummary('dispatch-bad-date', {
      createdAt: { toDate: () => { throw new Error('malformed timestamp'); } },
    })).toEqual({ id: 'dispatch-bad-date', status: 'unknown' });
    expect(toPublicDispatchSummary('dispatch-invalid-date', {
      createdAt: { toDate: () => new Date(Number.NaN) },
    })).toEqual({ id: 'dispatch-invalid-date', status: 'unknown' });
  });

  it('normalizes case for known statuses', () => {
    expect(toPublicDispatchSummary('dispatch-5', { status: 'COMPLETED' }).status).toBe('completed');
  });
});
