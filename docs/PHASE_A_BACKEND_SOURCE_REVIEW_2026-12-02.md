# FireBuddy — Phase A/B Source Review Findings

**Review date:** 2026-12-02  
**Reviewed ref:** `chatgpt/phases-a-e-consolidation`  
**Scope:** source-level review only. No hosted project, production data, provider secret, or live emergency workflow was accessed.

## Critical — provider Edge Functions lack application-level authorization

The following handlers accept requests and use provider credentials without verifying a Firebase staff identity and role inside the handler:

- `compute-route`
- `route-matrix`
- `nearby-emergency-services`
- `fetch-firms-fires`
- `translate-ui`

The Supabase publishable/anon key is intended to be present in browser code and is not proof of staff identity. A gateway check that accepts the public Supabase role does not establish dispatcher/admin authorization. Until an explicit access model and server-side verification exist, these functions can be abused to consume paid provider quota. Keep production credentials and usage limited; implement authentication, role checks where appropriate, durable rate limits, per-user quotas, timeouts, concurrency caps, request-size limits and safe error responses.

## High — Firebase role administration needs stronger guarantees

In `supabase/functions/firebase-roles/index.ts`:

- The audit helper catches and logs failures but does not propagate the failure to the caller; role mutations can return success without a durable audit record.
- The bootstrap flow checks all Firebase users for an existing admin, then sets a claim. The check and claim assignment are not atomic, so concurrent bootstrap requests need a server-side single-winner lock.
- The `list` action reads only the first 1,000 users, unlike the bootstrap scan which paginates.
- `setRole` does not reject disabled or unverified target accounts.
- `setRole` rebuilds custom claims rather than preserving unrelated existing claims, and can leave a stale `vehicleId` claim when a user changes away from responder.
- The caller's verified-email and admin-claim checks are useful controls, but must be covered by tests for revoked tokens, disabled accounts, stale claims and wrong roles.

Required remediation: make role mutation and audit outcomes explicit; fail closed if audit cannot be durably recorded; serialize first-admin bootstrap; paginate list operations; validate target account state; preserve or deliberately clear claims; add negative-case tests.

## High — incident data mapping fabricates operational values

In `src/integrations/firebase/incidents.ts`:

- Missing incident coordinates are mapped to latitude/longitude `0,0`, which can create a false map location.
- Missing false-alarm score is replaced with a status-derived number.
- Spread prediction is always returned as `moderate`, regardless of source evidence.

Required remediation: represent missing coordinates, scores and predictions as unknown/null; make UI states explicit; never display inferred defaults as measured facts. Add mapper tests for absent, malformed and out-of-range values.

## High — dispatch mutations are multi-step client operations

In `src/integrations/firebase/dispatches.ts`:

- Dispatch creation, incident lifecycle changes, vehicle status updates and audit writes occur as separate client requests.
- Approval/rejection reads history then writes an updated history array, so concurrent updates can overwrite one another.
- A failure between writes can leave a dispatch and incident with inconsistent states.
- Actor identifiers are supplied by callers; rules and server-side records must bind actors to authenticated identities.
- Audit write failures are logged and swallowed by `writeAuditLog`, so callers cannot distinguish a completed action from an action whose audit record failed.

Required remediation: move privileged lifecycle/dispatch transitions to trusted server code or use suitable transactions; derive actor identity from verified auth; add idempotency keys; make partial failures visible and reconcilable; prevent duplicate approvals and repeated side effects.

## High — vehicle telemetry requires validation and freshness semantics

In `src/integrations/firebase/vehicles.ts`:

- The location writer accepts coordinates without checking geographic bounds or rejecting non-finite values before constructing a GeoPoint.
- Vehicle snapshots do not establish that a location is fresh; stale coordinates can appear current unless the UI checks timestamps.
- Client-side field writes must remain constrained to the authenticated responder's assigned vehicle and a strict allowlist of changed fields in Firestore rules.

Required remediation: validate coordinates and speed, bind writes to the authenticated vehicle claim, add stale-location states and test ownership/field-level denials.

## Medium — staff UI identity state is broader than authorization

In `src/integrations/firebase/staffAuth.ts`, `isStaff` is set true for any non-anonymous signed-in Firebase account even when the email is not verified or the user has no recognized role. The UI must not use `isStaff` alone to expose privileged operations. Derive a separate explicit authorization state requiring verified email and an allowed role, while keeping server rules authoritative.

## Medium — provider-specific correctness and resilience

- `fetch-firms-fires` uses a naive comma-split CSV parser, fixed Hyderabad bounding box, and does not enforce latitude/longitude bounds on parsed rows. CSV fields can legally contain quoted commas; malformed provider rows must not become incidents.
- `compute-route` and `route-matrix` read provider error bodies and return raw detail text to callers; return stable, sanitized error codes instead.
- Provider calls lack explicit abort timeouts and durable quota/rate controls.
- `nearby-emergency-services` accepts partial provider failure, but the UI must clearly label incomplete results and not imply that a partial list is exhaustive.
- `translate-ui` needs request-method enforcement, body-size limits, timeouts, per-client quotas and safe provider error handling.

## Verification required before closure

1. Add automated unit tests for the pure validators/mappers and role/permission decisions.
2. Add Edge Function integration tests with valid, expired, revoked, anonymous, wrong-role and malformed-token cases.
3. Add provider contract tests for malformed payloads, partial results, timeouts, quota exhaustion and upstream errors.
4. Add Firebase emulator workflow tests for all app reads/writes after the strict rules are enabled.
5. Add dispatch transaction/idempotency and audit-failure recovery tests.
6. Run browser/mobile E2E and staging tests with synthetic data.
7. Record exact commit SHA and passing checks. No source review alone constitutes production approval.

## Operational boundary

No real SOS intake, caller tracking, dispatch, responder mobilization or emergency notification should be enabled while these findings remain open. The SOS UI and backend lockdown are intentional safeguards, not completed live SOS functionality.
