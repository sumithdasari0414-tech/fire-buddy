import { describe, expect, it } from 'vitest';
import { CitizenSosError, parseCitizenSosResult } from '../../src/integrations/firebase/incidentIntake';

describe('parseCitizenSosResult', () => {
  it('accepts only a valid persisted incident receipt', () => {
    expect(parseCitizenSosResult({
      incidentId: 'incident-123',
      status: 'persisted',
      replayed: true,
      unexpected: 'discarded',
    })).toEqual({
      incidentId: 'incident-123',
      status: 'persisted',
      replayed: true,
    });
  });

  it('rejects malformed IDs, missing replay state and unconfirmed status', () => {
    expect(() => parseCitizenSosResult(null)).toThrow(CitizenSosError);
    expect(() => parseCitizenSosResult({ incidentId: 'bad/id', status: 'persisted', replayed: false })).toThrow(CitizenSosError);
    expect(() => parseCitizenSosResult({ incidentId: 'incident-1', status: 'queued', replayed: false })).toThrow(CitizenSosError);
    expect(() => parseCitizenSosResult({ incidentId: 'incident-1', status: 'persisted' })).toThrow(CitizenSosError);
  });
});
