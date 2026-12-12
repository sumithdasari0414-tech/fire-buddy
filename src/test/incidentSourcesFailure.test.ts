import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDocs } = vi.hoisted(() => ({ getDocs: vi.fn() }));

vi.mock("@/integrations/firebase/client", () => ({
  db: {},
  isFirebaseConfigured: true,
}));

vi.mock("firebase/firestore", () => ({
  Timestamp: class Timestamp {},
  collection: vi.fn(() => ({})),
  getDocs: (...args: unknown[]) => getDocs(...args),
  limit: vi.fn((value: number) => ({ limit: value })),
  query: vi.fn((...args: unknown[]) => args),
  where: vi.fn((...args: unknown[]) => args),
}));

import { fetchSourcesForIncident, mapSource } from "@/integrations/firebase/sources";

describe("incident source read failure handling", () => {
  beforeEach(() => getDocs.mockReset());

  it("surfaces Firestore permission failures instead of returning an empty source list", async () => {
    const denied = Object.assign(new Error("Missing or insufficient permissions"), {
      code: "permission-denied",
    });
    getDocs
      .mockRejectedValueOnce(denied)
      .mockResolvedValueOnce({ docs: [] });

    let receivedError: unknown;
    try {
      await fetchSourcesForIncident("synthetic-incident-01");
    } catch (error) {
      receivedError = error;
    }

    expect(receivedError).toBe(denied);
    expect(getDocs).toHaveBeenCalledTimes(2);
  });

  it("returns an empty list only when both supported queries succeed with no records", async () => {
    getDocs.mockResolvedValue({ docs: [] });

    await expect(fetchSourcesForIncident("synthetic-incident-02")).resolves.toEqual([]);
    expect(getDocs).toHaveBeenCalledTimes(2);
  });

  it("rejects a blank incident identifier before issuing any Firestore query", async () => {
    await expect(fetchSourcesForIncident("   ")).rejects.toThrow("A valid incident ID is required");
    expect(getDocs).not.toHaveBeenCalled();
  });
});


describe("incident source URL validation", () => {
  it("allows absolute HTTP and HTTPS source links", () => {
    expect(mapSource("source-1", { sourceUrl: "https://example.org/report" }).sourceUrl)
      .toBe("https://example.org/report");
    expect(mapSource("source-2", { sourceUrl: "http://example.org/report" }).sourceUrl)
      .toBe("http://example.org/report");
  });

  it("rejects script, data, relative, malformed, and credential-bearing URLs", () => {
    for (const sourceUrl of [
      "javascript:alert(1)",
      "data:text/html,unsafe",
      "/relative/path",
      "not a URL",
      "https://user:password@example.org/report",
    ]) {
      expect(mapSource("source-unsafe", { sourceUrl }).sourceUrl).toBe("");
    }
  });
});
