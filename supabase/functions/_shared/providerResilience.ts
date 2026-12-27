export type ProviderFailure = 'rate_limited' | 'timeout' | 'unavailable' | 'http_error' | 'malformed_response';
export type ProviderJsonResult =
  | { ok: true; data: unknown; retrievedAt: string }
  | { ok: false; reason: ProviderFailure; httpStatus: number };

export function classifyProviderHttpStatus(status: number): ProviderFailure | null {
  if (status >= 200 && status < 300) return null;
  if (status === 408 || status === 504) return 'timeout';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'unavailable';
  return 'http_error';
}

export function classifyProviderException(error: unknown): ProviderFailure {
  if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) return 'timeout';
  return 'unavailable';
}

export async function readProviderJson(response: Response, now = Date.now()): Promise<ProviderJsonResult> {
  const failure = classifyProviderHttpStatus(response.status);
  if (failure) return { ok: false, reason: failure, httpStatus: response.status };
  try {
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, reason: 'malformed_response', httpStatus: 502 };
    }
    return { ok: true, data, retrievedAt: new Date(now).toISOString() };
  } catch {
    return { ok: false, reason: 'malformed_response', httpStatus: 502 };
  }
}

export type ProviderFreshness = 'fresh' | 'stale' | 'future-dated' | 'unknown';

export function assessProviderTimestamp(
  value: unknown,
  now = Date.now(),
  maxAgeMs = 5 * 60_000,
): ProviderFreshness {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))
    || !Number.isFinite(now) || !Number.isFinite(maxAgeMs) || maxAgeMs < 0) return 'unknown';
  const timestamp = Date.parse(value);
  if (timestamp > now + 5 * 60_000) return 'future-dated';
  return now - timestamp > maxAgeMs ? 'stale' : 'fresh';
}
