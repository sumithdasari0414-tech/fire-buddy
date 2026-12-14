# Request timeout and freshness controls

The shared reliability module now provides:
- A bounded request timeout wrapper (1 ms to 120 seconds).
- AbortSignal propagation for transports that support cancellation.
- A timeout error with the standard `TIMEOUT` code.
- A Promise race so the caller receives a timeout even when an adapter ignores abort.
- Freshness validation that rejects stale/future observation times, malformed receive times, receive times earlier than observation, and invalid freshness windows.

The seven existing Firebase read-only callable adapters now specify a 10-second SDK timeout: staff context, incident summary, dispatch summary, alert summary, incident sources, station summary and vehicle summary. The shared wrapper remains available for adapters that need AbortSignal propagation. This does not claim that Supabase calls, external providers or every other network request are bounded. Provider-specific cancellation and retry behavior still requires integration tests. Do not retry non-idempotent writes unless the server enforces an idempotency key.
