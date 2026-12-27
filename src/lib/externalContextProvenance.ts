export type ContextProvider = 'maps' | 'weather' | 'hotspot';
export type ContextFreshness = 'fresh' | 'stale' | 'unknown' | 'future-dated';

export interface ExternalContextProvenance {
  provider: ContextProvider;
  sourceName: string;
  sourceReference: string;
  observedAt: string;
  retrievedAt: string;
  expiresAt: string;
  freshness: ContextFreshness;
}

export function assessContextFreshness(
  input: Pick<ExternalContextProvenance, 'observedAt' | 'retrievedAt' | 'expiresAt'>,
  now = Date.now(),
): ContextFreshness {
  const observed = Date.parse(input.observedAt);
  const retrieved = Date.parse(input.retrievedAt);
  const expires = Date.parse(input.expiresAt);
  if (![observed, retrieved, expires].every(Number.isFinite)) return 'unknown';
  if (observed > now + 5 * 60_000 || retrieved > now + 5 * 60_000) return 'future-dated';
  if (expires <= now || observed > retrieved) return 'stale';
  return 'fresh';
}

export function validateExternalContextProvenance(value: unknown): value is ExternalContextProvenance {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return ['maps', 'weather', 'hotspot'].includes(String(item.provider))
    && typeof item.sourceName === 'string' && item.sourceName.trim().length > 0 && item.sourceName.length <= 100
    && typeof item.sourceReference === 'string' && item.sourceReference.trim().length > 0 && item.sourceReference.length <= 200
    && ['observedAt', 'retrievedAt', 'expiresAt'].every((key) =>
      typeof item[key] === 'string' && Number.isFinite(Date.parse(item[key] as string)))
    && ['fresh', 'stale', 'unknown', 'future-dated'].includes(String(item.freshness));
}
