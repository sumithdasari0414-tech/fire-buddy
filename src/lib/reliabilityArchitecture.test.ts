import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isDataFresh,
  isRetryableFailure,
  RequestTimeoutError,
  retryDelayMs,
  withRequestTimeout,
} from "./reliabilityArchitecture";

const NOW = Date.parse("2026-12-14T12:00:00.000Z");

afterEach(() => vi.useRealTimers());

describe("retry classification", () => {
  it.each(["TIMEOUT", "DEPENDENCY_UNAVAILABLE"] as const)(
    "marks %s as retryable",
    (code) => expect(isRetryableFailure(code)).toBe(true),
  );

  it.each(["VALIDATION", "AUTHENTICATION", "AUTHORIZATION", "CONFLICT", "INTERNAL"] as const)(
    "does not retry %s automatically",
    (code) => expect(isRetryableFailure(code)).toBe(false),
  );
});

describe("bounded retry delay", () => {
  it.each([
    [0, 250],
    [1, 500],
    [2, 1000],
    [3, 2000],
    [5, 8000],
    [10, 8000],
    [100, 8000],
  ])("returns the bounded delay for attempt %i", (attempt, expected) => {
    expect(retryDelayMs(attempt)).toBe(expected);
  });

  it("supports an explicit base and maximum", () => {
    expect(retryDelayMs(0, 100, 500)).toBe(100);
    expect(retryDelayMs(3, 100, 500)).toBe(500);
  });

  it.each([
    [-1, 250, 8000],
    [1.5, 250, 8000],
    [Number.NaN, 250, 8000],
    [Number.POSITIVE_INFINITY, 250, 8000],
    [1, -1, 8000],
    [1, 250, -1],
    [1, Number.NaN, 8000],
    [1, 250, Number.POSITIVE_INFINITY],
  ])("returns zero for invalid retry policy (%s, %s, %s)", (attempt, base, max) => {
    expect(retryDelayMs(attempt, base, max)).toBe(0);
  });
});

describe("data freshness and provenance", () => {
  const valid = {
    provenance: "verified-backend" as const,
    observedAt: "2026-12-14T11:59:00.000Z",
  };

  it("accepts a verified observation within the age boundary", () => {
    expect(isDataFresh(valid, NOW, 60_000)).toBe(true);
  });

  it("rejects observations older than the configured maximum age", () => {
    expect(isDataFresh(valid, NOW, 59_999)).toBe(false);
  });

  it("rejects unavailable provenance even with a recent timestamp", () => {
    expect(isDataFresh({ ...valid, provenance: "unavailable-or-stale" }, NOW)).toBe(false);
  });

  it.each([undefined, "", "not-a-date"])(
    "rejects missing or invalid observation timestamps (%s)",
    (observedAt) => {
      expect(isDataFresh({ provenance: "verified-backend", observedAt }, NOW)).toBe(false);
    },
  );

  it("rejects future observations", () => {
    expect(isDataFresh({ ...valid, observedAt: "2026-12-14T12:00:00.001Z" }, NOW)).toBe(false);
  });

  it("rejects invalid current time and non-positive or non-finite age limits", () => {
    expect(isDataFresh(valid, Number.NaN)).toBe(false);
    expect(isDataFresh(valid, NOW, 0)).toBe(false);
    expect(isDataFresh(valid, NOW, -1)).toBe(false);
    expect(isDataFresh(valid, NOW, Number.POSITIVE_INFINITY)).toBe(false);
  });

  it("rejects received timestamps that are invalid, future-dated, or earlier than observation", () => {
    expect(isDataFresh({ ...valid, receivedAt: "bad" }, NOW)).toBe(false);
    expect(isDataFresh({ ...valid, receivedAt: "2026-12-14T12:00:00.001Z" }, NOW)).toBe(false);
    expect(isDataFresh({ ...valid, receivedAt: "2026-12-14T11:58:59.999Z" }, NOW)).toBe(false);
  });

  it("accepts a received timestamp between observation and now", () => {
    expect(isDataFresh({ ...valid, receivedAt: "2026-12-14T11:59:30.000Z" }, NOW)).toBe(true);
  });
});

describe("request timeout boundary", () => {
  it("passes a cooperative abort signal to the adapter", async () => {
    let receivedSignal: AbortSignal | undefined;
    await withRequestTimeout(async (signal) => {
      receivedSignal = signal;
      return "ok";
    }, 100);
    expect(receivedSignal).toBeDefined();
    expect(receivedSignal?.aborted).toBe(false);
  });

  it("aborts the adapter signal and rejects when the deadline expires", async () => {
    vi.useFakeTimers();
    let receivedSignal: AbortSignal | undefined;
    const pending = withRequestTimeout(
      (signal) => {
        receivedSignal = signal;
        return new Promise<string>(() => undefined);
      },
      50,
    );
    const assertion = expect(pending).rejects.toBeInstanceOf(RequestTimeoutError);
    await vi.advanceTimersByTimeAsync(50);
    await assertion;
    expect(receivedSignal?.aborted).toBe(true);
  });

  it("preserves adapter failures without translating them to timeout errors", async () => {
    const failure = new Error("adapter failed");
    await expect(withRequestTimeout(async () => {
      throw failure;
    }, 100)).rejects.toBe(failure);
  });

  it.each([0, -1, 120_001, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid timeout %s",
    async (timeoutMs) => {
      await expect(withRequestTimeout(async () => "unused", timeoutMs)).rejects.toBeInstanceOf(RangeError);
    },
  );
});
