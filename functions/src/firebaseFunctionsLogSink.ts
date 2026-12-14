import type {
  OperationalLogLevel,
  OperationalLogRecord,
  StructuredLogSink,
} from './structuredOperationalLogger';

type ConsoleLogMethod = (message?: unknown, ...optionalParams: unknown[]) => void;
export interface FirebaseFunctionsRuntimeConsole {
  info: ConsoleLogMethod;
  warn: ConsoleLogMethod;
  error: ConsoleLogMethod;
}

/**
 * Cloud Functions captures stdout/stderr into Cloud Logging. Emit one JSON
 * record so the platform can index the allowlisted fields as structured data.
 */
export class FirebaseFunctionsStructuredLogSink implements StructuredLogSink {
  constructor(private readonly runtimeConsole: FirebaseFunctionsRuntimeConsole = console) {}

  write(level: OperationalLogLevel, record: OperationalLogRecord): void {
    const safeRecord = Object.freeze({ ...record });
    const serialized = JSON.stringify({
      severity: level.toUpperCase(),
      message: 'FireBuddy operational event',
      ...safeRecord,
    });
    this.runtimeConsole[level](serialized);
  }
}
