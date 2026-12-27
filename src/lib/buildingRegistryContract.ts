export type BuildingObservationQuality = 'verified' | 'owner-reported' | 'estimated' | 'unknown';

export interface BuildingObservation {
  buildingId: string;
  sourceId: string;
  sourceReference: string;
  observedAt: string;
  receivedAt: string;
  quality: BuildingObservationQuality;
  temperatureC?: number;
  humidityPct?: number;
  occupancyRange?: 'low' | 'moderate' | 'high';
  detectorStatus?: 'operational' | 'fault' | 'unknown';
}

export type BuildingObservationIssue =
  | 'identity_invalid' | 'source_missing' | 'timestamp_invalid'
  | 'observation_stale' | 'observation_from_future' | 'quality_unknown'
  | 'temperature_out_of_range' | 'humidity_out_of_range';

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function validateBuildingObservation(
  value: unknown,
  now = Date.now(),
  maxAgeMs = 24 * 60 * 60 * 1000,
): BuildingObservationIssue[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['identity_invalid'];
  const item = value as Record<string, unknown>;
  const issues: BuildingObservationIssue[] = [];
  if (typeof item.buildingId !== 'string' || !SAFE_ID.test(item.buildingId)) issues.push('identity_invalid');
  if (typeof item.sourceId !== 'string' || !SAFE_ID.test(item.sourceId)
    || typeof item.sourceReference !== 'string' || !SAFE_ID.test(item.sourceReference)) issues.push('source_missing');
  const observed = typeof item.observedAt === 'string' ? Date.parse(item.observedAt) : NaN;
  const received = typeof item.receivedAt === 'string' ? Date.parse(item.receivedAt) : NaN;
  if (!Number.isFinite(observed) || !Number.isFinite(received)) issues.push('timestamp_invalid');
  else {
    if (observed > now + 5 * 60_000 || received > now + 5 * 60_000) issues.push('observation_from_future');
    if (now - observed > maxAgeMs) issues.push('observation_stale');
  }
  if (!['verified', 'owner-reported', 'estimated', 'unknown'].includes(String(item.quality))
    || item.quality === 'unknown') issues.push('quality_unknown');
  if (item.temperatureC !== undefined
    && (typeof item.temperatureC !== 'number' || !Number.isFinite(item.temperatureC)
      || item.temperatureC < -80 || item.temperatureC > 80)) issues.push('temperature_out_of_range');
  if (item.humidityPct !== undefined
    && (typeof item.humidityPct !== 'number' || !Number.isFinite(item.humidityPct)
      || item.humidityPct < 0 || item.humidityPct > 100)) issues.push('humidity_out_of_range');
  return issues;
}

export function hasConflictingBuildingObservations(observations: readonly BuildingObservation[]): boolean {
  const sources = new Set(observations.map((item) => item.sourceId));
  if (sources.size < 2) return false;
  const latestBySource = new Map<string, BuildingObservation>();
  for (const item of observations) {
    const current = latestBySource.get(item.sourceId);
    if (!current || Date.parse(item.observedAt) > Date.parse(current.observedAt)) {
      latestBySource.set(item.sourceId, item);
    }
  }
  const latest = [...latestBySource.values()];
  const temperatures = latest.map((item) => item.temperatureC).filter((v): v is number => typeof v === 'number');
  const humidity = latest.map((item) => item.humidityPct).filter((v): v is number => typeof v === 'number');
  return (temperatures.length > 1 && Math.max(...temperatures) - Math.min(...temperatures) >= 10)
    || (humidity.length > 1 && Math.max(...humidity) - Math.min(...humidity) >= 25);
}
