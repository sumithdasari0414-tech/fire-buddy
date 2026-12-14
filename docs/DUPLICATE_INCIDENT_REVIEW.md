# Duplicate incident candidate review

## Purpose
Surface conservative possible-duplicate candidates for a human dispatcher to review. A candidate is not a determination that two reports describe the same event.

## Candidate signals
- Same organisation and station scope.
- Same normalized incident category.
- Reported timestamps within a configurable, bounded review window (default 15 minutes).
- Both records must have usable provenance; unavailable or stale sources are rejected.

The first implementation deliberately does not compare caller identity, phone number, precise resident location, free-text narrative or other sensitive personal details.

## Human review
Only a dispatcher or administrator may record one of three outcomes:
- `confirmed-duplicate`
- `distinct-incidents`
- `deferred`

A reviewer UID, role, timestamp and reason are required. The review record is a separate artifact and must be persisted with immutable audit history by a future trusted backend service.

## Safety and consistency boundaries
- Candidate generation does not merge incidents.
- Candidate generation does not close, suppress or change either incident.
- A confirmed duplicate is a human review label only; a separately approved lifecycle workflow would be needed to link records while preserving both histories.
- No dispatch, notification, SOS, evacuation or responder action is triggered.
- Cross-organisation and cross-station comparisons fail closed.
- The current implementation includes a pure policy module and an unexported server-side transaction foundation for creating candidate records and recording human review with audit events. It is not exposed as a callable, connected to a dashboard queue or live operations. The trusted caller must construct the actor from verified identity and canonical membership before invoking it.

## Next integration gates
1. Add a server-side, organisation/station-scoped candidate query to populate the review queue.
2. Persist candidate and review records transactionally with immutable audit events.
3. Enforce reviewer membership from the canonical trusted resolver inside the backend.
4. Add emulator tests for cross-tenant access, concurrent review and idempotent review submission.
5. Add a permission-filtered dashboard review queue only after the backend boundary is approved.
