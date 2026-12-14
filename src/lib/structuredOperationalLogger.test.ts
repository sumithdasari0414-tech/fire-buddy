import { describe, expect, it } from "vitest";
import { createOperationalLogRecord, writeOperationalLog, type OperationalLogRecord } from "../../functions/src/structuredOperationalLogger";

describe("privacy-minimized structured operational logger", () => {
  it("emits only allowlisted metadata", () => {
    const record = createOperationalLogRecord({
      eventName: "incident.command", requestId: "request-123", action: "incident.verify",
      resourceType: "incident", outcome: "success", durationMs: 125,
      dependency: "firestore", errorCode: undefined,
      ...({ callerPhone: "+100000000", address: "private address", narrative: "private details" } as object),
    });
    expect(record).toEqual({
      eventName: "incident.command", requestId: "request-123", action: "incident.verify",
      resourceType: "incident", outcome: "success", durationMs: 125, dependency: "firestore",
    });
    expect(record && "callerPhone" in record).toBe(false);
  });

  it("rejects malformed or free-text metadata", () => {
    expect(createOperationalLogRecord({
      eventName: "incident command with caller name", requestId: "request-1",
      action: "verify", resourceType: "incident", outcome: "success",
    })).toBeNull();
    expect(createOperationalLogRecord({
      eventName: "incident.command", requestId: "request-1", action: "verify",
      resourceType: "incident", outcome: "success", durationMs: -1,
    })).toBeNull();
  });

  it("writes only sanitized records to the supplied sink", () => {
    const writes: OperationalLogRecord[] = [];
    const sink = { write: (_level: "info" | "warn" | "error", record: OperationalLogRecord) => writes.push(record) };
    expect(writeOperationalLog(sink, "warn", {
      eventName: "auth.denied", requestId: "request-2", action: "membership.resolve",
      resourceType: "membership", outcome: "denied", errorCode: "AUTHORIZATION",
    })).toBe(true);
    expect(writes).toHaveLength(1);
    expect(writeOperationalLog(sink, "warn", {
      eventName: "auth denied with email user@example.com", requestId: "request-2",
      action: "membership.resolve", resourceType: "membership", outcome: "denied",
    })).toBe(false);
  });
});
