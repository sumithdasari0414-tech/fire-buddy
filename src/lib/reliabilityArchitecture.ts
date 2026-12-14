/** Shared reliability and data-source semantics for future service adapters. */
export type DataSourceProvenance =
  | "synthetic-demo"
  | "external-provider"
  | "verified-backend"
  | "unavailable-or-stale";

export interface DataSourceIndicator {
  readonly provenance: DataSourceProvenance;
  readonly observedAt?: string;
  readonly receivedAt?: string;
  readonly sourceName?: string;
}

export type OperationalHealth =
  | { readonly state: "verified-healthy"; readonly checkedAt: string; readonly source: "backend-health-check" }
  | { readonly state: "degraded"; readonly checkedAt: string; readonly reason: string; readonly source: "backend-health-check" }
  | { readonly state: "unavailable"; readonly checkedAt: string; readonly reason: string; readonly source: "backend-health-check" }
  | { readonly state: "simulated"; readonly checkedAt: string; readonly source: "demo-fixture" }
  | { readonly state: "unknown"; readonly reason: string };

export type ApplicationErrorCode =
  | "VALIDATION"
  | "AUTHENTICATION"
  | "AUTHORIZATION"
  | "CONFLICT"
  | "TIMEOUT"
  | "DEPENDENCY_UNAVAILABLE"
  | "INTERNAL";

export interface ApplicationError {
  readonly code: ApplicationErrorCode;
  readonly message: string;
  readonly retryable: boolean;
  readonly requestId: string;
}

export function isRetryableFailure(code: ApplicationErrorCode): boolean {
  return code === "TIMEOUT" || code === "DEPENDENCY_UNAVAILABLE";
}

/** Exponential backoff policy descriptor; execution and jitter belong server-side. */
export function retryDelayMs(attempt: number, baseMs = 250, maxMs = 8000): number {
  if (!Number.isSafeInteger(attempt) || attempt < 0) return 0;
  if (!Number.isFinite(baseMs) || baseMs < 0 || !Number.isFinite(maxMs) || maxMs < 0) return 0;
  return Math.min(maxMs, baseMs * 2 ** Math.min(attempt, 10));
}

export function isDataFresh(
  indicator: DataSourceIndicator,
  now = Date.now(),
  maxAgeMs = 5 * 60 * 1000,
): boolean {
  if (indicator.provenance === "unavailable-or-stale" || !indicator.observedAt) return false;
  if (!Number.isFinite(now) || !Number.isFinite(maxAgeMs) || maxAgeMs <= 0) return false;
  const observedAt = Date.parse(indicator.observedAt);
  if (!Number.isFinite(observedAt) || observedAt > now || now - observedAt > maxAgeMs) return false;
  if (indicator.receivedAt !== undefined) {
    const receivedAt = Date.parse(indicator.receivedAt);
    if (!Number.isFinite(receivedAt) || receivedAt > now || receivedAt < observedAt) return false;
  }
  return true;
}

/** Timeout wrapper for an adapter request; aborts cooperative transports and rejects regardless. */
export class RequestTimeoutError extends Error {
  readonly code = "TIMEOUT" as const;
  constructor() {
    super("The request exceeded its configured time limit.");
    this.name = "RequestTimeoutError";
  }
}

export async function withRequestTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  timeoutMs = 10_000,
): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000) {
    throw new RangeError("timeoutMs must be between 1 and 120000 milliseconds.");
  }
  const controller = new AbortController();
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      controller.abort();
      reject(new RequestTimeoutError());
    }, timeoutMs);
  });
  try {
    return await Promise.race([operation(controller.signal), timeout]);
  } finally {
    if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
  }
}

export const RELIABILITY_CAPABILITIES = Object.freeze({
  standardizedErrorsDefined: true,
  retryPolicyDefined: true,
  timeoutEnforcementImplemented: true,
  healthChecksConnected: false,
  backupAndRestoreVerified: false,
  reconciliationWorkerImplemented: false,
  structuredLoggingConnected: false,
});
