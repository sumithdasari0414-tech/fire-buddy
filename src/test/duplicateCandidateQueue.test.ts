import { describe, expect, it } from 'vitest';
import { parsePublicDuplicateCandidate } from '../../functions/src/duplicateCandidateQueue';

const valid = {
  candidateId: 'dup-12345678', firstIncidentId: 'incident-a', secondIncidentId: 'incident-b',
  organizationId: 'org-a', stationId: 'station-a', category: 'smoke',
  timeDifferenceMinutes: 8, status: 'pending-review', automaticAction: 'none',
  createdAt: '2026-12-14T10:00:00.000Z',
  reporterPhone: '+000000000', address: 'private address', narrative: 'sensitive incident narrative',
};

describe('public duplicate candidate projection', () => {
  it('returns only allowlisted review metadata', () => {
    const result = parsePublicDuplicateCandidate('dup-12345678', valid);
    expect(result).toEqual({
      candidateId: 'dup-12345678', firstIncidentId: 'incident-a', secondIncidentId: 'incident-b',
      organizationId: 'org-a', stationId: 'station-a', category: 'smoke',
      timeDifferenceMinutes: 8, status: 'pending-review', createdAt: '2026-12-14T10:00:00.000Z',
    });
    expect(result && 'reporterPhone' in result).toBe(false);
  });

  it.each([
    [{ ...valid, automaticAction: 'merge' }],
    [{ ...valid, status: 'confirmed-duplicate' }],
    [{ ...valid, firstIncidentId: 'bad/id' }],
    [{ ...valid, secondIncidentId: 'incident-a' }],
    [{ ...valid, timeDifferenceMinutes: 61 }],
    [{ ...valid, createdAt: 'not-a-date' }],
  ])('rejects malformed or non-pending records', (record) => {
    expect(parsePublicDuplicateCandidate('dup-12345678', record)).toBeNull();
  });

  it('rejects a mismatched document and payload candidate ID', () => {
    expect(parsePublicDuplicateCandidate('dup-other', valid)).toBeNull();
  });
});
