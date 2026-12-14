import { afterEach, describe, expect, it, vi } from "vitest";
import { isDataFresh, withRequestTimeout, RequestTimeoutError } from "./reliabilityArchitecture";

afterEach(() => vi.useRealTimers());

describe("reliability request timeouts and freshness", () => {
  it("returns successful adapter results before timeout", async () => {
    const result = await withRequestTimeout(async () => "ok", 100);
    expect(result).toBe("ok");
  });

  it("aborts the adapter signal and rejects when the timeout expires", async () => {
    vi.useFakeTimers();
    let capturedSignal: AbortSignal | undefined;
    const pending = withRequestTimeout((signal) => {
      capturedSignal = signal;
      return new Promise<string>(() => undefined);
    }, 50);
    const assertion = expect(pending).rejects.toBeInstanceOf(RequestTimeoutError);
    await vi.advanceTimersByTimeAsync(50);
    await assertion;
    expect(capturedSignal?.aborted).toBe(true);
  });

  it("rejects invalid timeout values", async () => {
    await expect(withRequestTimeout(async () => "ok", 0)).rejects.toThrow(RangeError);
    await expect(withRequestTimeout(async () => "ok", 120001)).rejects.toThrow(RangeError);
  });

  it("rejects stale, future, malformed or impossible receive timestamps", () => {
    const now = Date.parse("2026-12-14T12:00:00.000Z");
    expect(isDataFresh({ provenance: "verified-backend", observedAt: "2026-12-14T11:59:00.000Z", receivedAt: "2026-12-14T11:59:10.000Z" }, now)).toBe(true);
    expect(isDataFresh({ provenance: "verified-backend", observedAt: "2026-12-14T11:00:00.000Z" }, now)).toBe(false);
    expect(isDataFresh({ provenance: "verified-backend", observedAt: "2026-12-14T12:01:00.000Z" }, now)).toBe(false);
    expect(isDataFresh({ provenance: "verified-backend", observedAt: "2026-12-14T11:59:00.000Z", receivedAt: "2026-12-14T11:58:00.000Z" }, now)).toBe(false);
    expect(isDataFresh({ provenance: "verified-backend", observedAt: "bad-date" }, now)).toBe(false);
  });
});
