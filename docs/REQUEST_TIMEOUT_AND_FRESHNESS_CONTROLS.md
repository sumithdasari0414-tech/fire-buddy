# Request timeout and freshness controls

The shared reliability module now provides:
- A bounded request timeout wrapper (1 ms to 120 seconds).
- AbortSignal propagation for transports that support cancellation.
- A timeout error with the standard `TIMEOUT` code.
- A Promise race so the caller receives a timeout even when an adapter ignores abort.
- Freshness validation that rejects stale/future observation times, malformed receive times, receive times earlier than observation, and invalid freshness windows.

The wrapper must be applied at each network adapter boundary. Adding the utility does not by itself prove every existing request is bounded. Provider-specific cancellation and retry behavior still requires integration tests. Do not retry non-idempotent writes unless the server enforces an idempotency key.
