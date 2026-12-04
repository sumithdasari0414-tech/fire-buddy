import { inspectRequestBodySize } from "./requestBody.ts";

function assertEquals<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
}

Deno.test("accepts a body exactly at the limit and preserves the original stream", async () => {
  const payload = JSON.stringify({ fixture: "synthetic" });
  const req = new Request("https://example.test/function", { method: "POST", body: payload });
  assertEquals(await inspectRequestBodySize(req, new TextEncoder().encode(payload).byteLength), "ok", "boundary result");
  assertEquals(await req.text(), payload, "original request body");
});

Deno.test("rejects an oversized body without Content-Length", async () => {
  const req = new Request("https://example.test/function", { method: "POST", body: "x".repeat(1024) });
  assertEquals(req.headers.has("content-length"), false, "content length header");
  assertEquals(await inspectRequestBodySize(req, 32), "too_large", "oversize result");
});

Deno.test("accepts a request without a body", async () => {
  const req = new Request("https://example.test/function", { method: "POST" });
  assertEquals(await inspectRequestBodySize(req, 0), "ok", "empty body result");
});

Deno.test("returns unreadable for a stream that errors", async () => {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) { controller.error(new Error("synthetic stream failure")); },
  });
  const req = new Request("https://example.test/function", { method: "POST", body: stream });
  assertEquals(await inspectRequestBodySize(req, 32), "unreadable", "errored stream result");
});

Deno.test("rejects invalid byte limits", async () => {
  const req = new Request("https://example.test/function", { method: "POST" });
  let rejected = false;
  try { await inspectRequestBodySize(req, -1); } catch (error) { rejected = error instanceof RangeError; }
  assertEquals(rejected, true, "negative byte limit rejection");
  let fractionalRejected = false;
  try { await inspectRequestBodySize(req, 1.5); } catch (error) { fractionalRejected = error instanceof RangeError; }
  assertEquals(fractionalRejected, true, "fractional byte limit rejection");
});
