import { describe, expect, it } from 'vitest';
import { parsePublicDispatchSummary } from '../integrations/firebase/dispatchSummaryContract';

describe('dispatch summary response contract', () => {
  it('accepts a valid response and strips unapproved fields', () => {
    expect(parsePublicDispatchSummary({
      id: 'dispatch-1',
      status: 'assigned',
      createdAt: '2026-12-12T10:00:00.000Z',
      responderUid: 'forged-private',
      route: ['private'],
      latitude: 17.4,
    }, 'dispatch-1')).toEqual({
      id: 'dispatch-1',
      status: 'assigned',
      createdAt: '2026-12-12T10:00:00.000Z',
    });
  });

  it('rejects malformed payloads and mismatched identities', () => {
    expect(() => parsePublicDispatchSummary(null, 'dispatch-1')).toThrow(/malformed/);
    expect(() => parsePublicDispatchSummary({ id: 'dispatch-2', status: 'pending' }, 'dispatch-1'))
      .toThrow(/identity/);
  });

  it('rejects unknown statuses and invalid timestamps', () => {
    expect(() => parsePublicDispatchSummary({ id: 'dispatch' + String.fromCharCode(133) + '1', status: 'pending' }, 'dispatch' + String.fromCharCode(133) + '1')).toThrow(/identity/);
    expect(() => parsePublicDispatchSummary({ id: 'dispatch-1', status: 'responding' }, 'dispatch-1'))
      .toThrow(/status/);
    expect(() => parsePublicDispatchSummary({
      id: 'dispatch-1', status: 'pending', createdAt: 'invalid',
    }, 'dispatch-1')).toThrow(/timestamp/);
  });
});
