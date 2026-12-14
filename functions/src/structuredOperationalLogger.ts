/**
 * Privacy-minimized structured operational logging boundary.
 * Only explicitly allowlisted scalar metadata is emitted; arbitrary payloads,
 * caller details, locations, credentials and free-text narratives are omitted.
 */
export type OperationalLogOutcome = "success" | "denied" | "failure" | "timeout";
export type OperationalLogLevel = "info" | "warn" | "error";
export interface OperationalLogInput {
  readonly eventName: string;
  readonly requestId: string;
  readonly action: string;
  readonly resourceType: "incident" | "dispatch" | "membership" | "integration" | "system";
  readonly outcome: OperationalLogOutcome;
  readonly durationMs?: number;
  readonly dependency?: string;
  readonly errorCode?: string;
}
export interface OperationalLogRecord {
  readonly eventName: string;
  readonly requestId: string;
  readonly action: string;
  readonly resourceType: OperationalLogInput["resourceType"];
  readonly outcome: OperationalLogOutcome;
  readonly durationMs?: number;
  readonly dependency?: string;
  readonly errorCode?: string;
}
export interface StructuredLogSink {
  write(level: OperationalLogLevel, record: OperationalLogRecord): void;
}
const SAFE_TOKEN = /^[a-zA-Z0-9._:-]{1,128}$/;
const SAFE_ERROR = /^[A-Z0-9_]{1,64}$/;

export function createOperationalLogRecord(input: OperationalLogInput): OperationalLogRecord | null {
  if (!input || !SAFE_TOKEN.test(input.eventName) || !SAFE_TOKEN.test(input.requestId) ||
      !SAFE_TOKEN.test(input.action) ||
      !["incident", "dispatch", "membership", "integration", "system"].includes(input.resourceType) ||
      !["success", "denied", "failure", "timeout"].includes(input.outcome)) return null;
  if (input.durationMs !== undefined &&
      (!Number.isFinite(input.durationMs) || input.durationMs < 0 || input.durationMs > 3_600_000)) return null;
  if (input.dependency !== undefined && !SAFE_TOKEN.test(input.dependency)) return null;
  if (input.errorCode !== undefined && !SAFE_ERROR.test(input.errorCode)) return null;
  return Object.freeze({
    eventName: input.eventName,
    requestId: input.requestId,
    action: input.action,
    resourceType: input.resourceType,
    outcome: input.outcome,
    ...(input.durationMs === undefined ? {} : { durationMs: input.durationMs }),
    ...(input.dependency === undefined ? {} : { dependency: input.dependency }),
    ...(input.errorCode === undefined ? {} : { errorCode: input.errorCode }),
  });
}

export function writeOperationalLog(
  sink: StructuredLogSink,
  level: OperationalLogLevel,
  input: OperationalLogInput,
): boolean {
  const record = createOperationalLogRecord(input);
  if (!record) return false;
  sink.write(level, record);
  return true;
}
