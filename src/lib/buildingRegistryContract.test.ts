import { describe, expect, it } from 'vitest';
import { hasConflictingBuildingObservations, validateBuildingObservation, type BuildingObservation } from './buildingRegistryContract';

const base: BuildingObservation = {
  buildingId: 'building-1', sourceId: 'sensor-a', sourceReference: 'record-a',
  observedAt: '2026-12-27T10:00:00.000Z', receivedAt: '2026-12-27T10:01:00.000Z',
  quality: 'verified', temperatureC: 28, humidityPct: 45,
};

describe('building registry observation validation', () => {
  it('accepts a complete fresh sourced observation', () => {
    expect(validateBuildingObservation(base, Date.parse('2026-12-27T10:02:00.000Z'))).toEqual([]);
  });
  it('rejects missing identity/source, stale and future observations, and out-of-range readings', () => {
    expect(validateBuildingObservation({ ...base, sourceReference: '' }, Date.parse(base.receivedAt))).toContain('source_missing');
    expect(validateBuildingObservation({ ...base, observedAt: '2026-12-20T10:00:00.000Z' }, Date.parse(base.receivedAt))).toContain('observation_stale');
    expect(validateBuildingObservation({ ...base, observedAt: '2027-01-01T10:00:00.000Z' }, Date.parse(base.receivedAt))).toContain('observation_from_future');
    expect(validateBuildingObservation({ ...base, temperatureC: 100 }, Date.parse(base.receivedAt))).toContain('temperature_out_of_range');
    expect(validateBuildingObservation({ ...base, humidityPct: 150 }, Date.parse(base.receivedAt))).toContain('humidity_out_of_range');
  });
  it('flags conflicting latest readings from independent sources for human verification', () => {
    const other = { ...base, sourceId: 'sensor-b', sourceReference: 'record-b', temperatureC: 42 };
    expect(hasConflictingBuildingObservations([base, other])).toBe(true);
    expect(hasConflictingBuildingObservations([base, { ...other, temperatureC: 31 }])).toBe(false);
  });
});
