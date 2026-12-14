import { describe, expect, it, vi } from 'vitest';
import { FirebaseFunctionsStructuredLogSink } from '../../functions/src/firebaseFunctionsLogSink';
import type { OperationalLogRecord } from '../../functions/src/structuredOperationalLogger';

describe('Firebase Functions structured log sink', () => {
  it('writes one JSON record with only the sanitized fields', () => {
    const info = vi.fn();
    const warn = vi.fn();
    const error = vi.fn();
    const sink = new FirebaseFunctionsStructuredLogSink({ info, warn, error });
    const record: OperationalLogRecord = {
      eventName: 'duplicate-review', requestId: 'request-1', action: 'candidate.review',
      resourceType: 'incident', outcome: 'success', durationMs: 42, dependency: 'firestore',
    };
    sink.write('info', record);
    expect(info).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(info.mock.calls[0][0] as string);
    expect(parsed).toMatchObject({
      severity: 'INFO', message: 'FireBuddy operational event',
      eventName: 'duplicate-review', requestId: 'request-1',
      action: 'candidate.review', outcome: 'success', durationMs: 42,
    });
    expect(parsed).not.toHaveProperty('uid');
    expect(parsed).not.toHaveProperty('reviewReason');
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('routes denied and failed outcomes to warn and error streams', () => {
    const info = vi.fn();
    const warn = vi.fn();
    const error = vi.fn();
    const sink = new FirebaseFunctionsStructuredLogSink({ info, warn, error });
    const record: OperationalLogRecord = {
      eventName: 'duplicate-review', requestId: 'request-2', action: 'candidate.review',
      resourceType: 'incident', outcome: 'denied',
    };
    sink.write('warn', record);
    sink.write('error', { ...record, outcome: 'failure' });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
  });
});
