# Security and privacy acceptance record — 2026-12-04

**Status: NOT ACCEPTED.** This is an evidence checklist for an isolated, synthetic-data staging environment. It is not a legal opinion, certification, penetration-test report or authorization to process real emergency data.

## Scope and safety boundary

The current public build must remain a non-operational demo. SOS intake, caller identification/location, dispatch mutation, responder mobilisation, fleet/GPS tracking, emergency notifications and real emergency-response recommendations must remain unavailable.

Do not use real callers, incident records, precise personal locations, responder identities, health information or government operational records in test fixtures, screenshots, logs or CI artifacts.

## Required acceptance matrix

| Control area | Required evidence | Current status |
|---|---|---|
| Data inventory and purpose | Approved inventory of each field, purpose, source, recipient and retention period | Pending owner/privacy reviewer |
| Data minimisation | Demonstrate that demo and staging collect only required synthetic/test data | Partial; public demo panels disabled |
| Authentication | Valid, expired, revoked, anonymous and unverified-token tests against isolated staging identity service | Partial; pure claim policy tested, live Admin verification not exercised |
| Authorisation | Role matrix tested for every endpoint and record type; no client-supplied role trust | Partial; middleware and shared claim policy implemented; hosted verification pending |
| Tenant/record isolation | Negative tests proving one user/role cannot read or mutate another user's restricted records | Pending comprehensive synthetic integration |
| Transport and storage | Provider configuration evidence for TLS, encryption at rest, key management and restricted service accounts | Pending owner-controlled staging |
| Secrets | Secret scan, history review, rotation/revocation evidence, source-map and client-bundle checks | Pending owner action and independent review |
| Logging and telemetry | Sanitized sample logs; prove no tokens, request bodies, phone numbers, names, exact locations or message content are emitted | Partial; raw error and incident-record logging removed from reviewed helpers; full log review pending |
| Retention and deletion | Approved retention schedule, deletion workflow, backup expiry and deletion verification | Pending owner/privacy reviewer |
| Data subject requests | Defined access/correction/deletion request owner and procedure, where applicable | Pending owner/legal review |
| Third-party providers | Approved provider inventory, contracts/terms, data flows, region and subprocessors | Pending owner review |
| Incident response | Security/privacy incident escalation, containment, evidence preservation and notification decision owner | Pending operational owner |
| Accessibility | Keyboard, screen-reader, contrast, zoom and reduced-motion acceptance evidence | Pending full QA |
| Backup and recovery | Synthetic-only restore drill with access-control revalidation and measured RPO/RTO | Not performed |
| Independent review | Written security and privacy sign-off for exact release SHA and scope | Not obtained |

## Mandatory test scenarios

Run only with synthetic accounts and fixtures in isolated staging:

1. Anonymous, unverified, disabled, expired and revoked identities are denied.
2. Each role is denied every endpoint and record outside its allowlist.
3. A client cannot grant itself a role, change ownership, or submit another user's identity as authority.
4. Cross-user and cross-role read/write attempts fail, including direct API calls that bypass the UI.
5. Malformed, oversized, replayed and duplicate requests fail safely without partial writes.
6. Provider timeout, quota exhaustion, malformed response and dependency outage produce bounded, non-sensitive errors.
7. Logs and CI artifacts contain no bearer tokens, secrets, caller details, message content or precise location data.
8. Data deletion, backup expiry and restore do not silently reintroduce records that should have been removed.
9. Public demo pages make no requests to Firebase/Supabase and do not expose staff or emergency controls.
10. Security controls remain enforced when the UI is bypassed or a client is modified.

## Release decision record

| Field | Required entry |
|---|---|
| Exact commit SHA | Pending |
| Environment/project identifiers (non-secret) | Pending owner |
| Data classification and approved use | Pending owner/privacy reviewer |
| Security reviewer and date | Pending |
| Privacy/legal reviewer and date | Pending |
| Open findings and risk acceptance owner | Pending |
| Operational scope approved | No |
| Emergency-response approval | Not granted |

## Stop conditions

Stop acceptance and keep the affected integration disabled if a test exposes restricted records, a token or secret, real personal data, an unauthorised mutation, an unbounded retry/duplicate effect, or a failure that can be mistaken for successful processing.

A passing CI run does not replace hosted authorization tests, provider contract review, privacy review, penetration testing or an independent operational safety assessment.


## Follow-up hardening — non-operational write boundary

The next engineering session identified that the dispatch console was disabled, but the incident detail lifecycle control still exposed Firestore status mutations. The demo UI alone was not a sufficient boundary.

The following client-side write paths now fail closed with a single explicit non-operational error, even if Firebase configuration is present:
- Incident lifecycle status changes.
- Dispatch request, approval, rejection, completion and external-reference writes.
- Responder vehicle GPS and vehicle-status writes.

The incident lifecycle component is now a read-only timeline with no mutation button. Added regression tests use synthetic IDs and a mocked Firebase client marked as configured to prove the write methods reject before reaching Firestore.

This is repository-level defence in depth, not a substitute for backend security rules, provider-side controls or independent review. The complete CI, browser, Firestore emulator, Supabase migration, Deno policy and dependency-audit matrix passed on code commit `16f1461036ccc6bb87cc24b322e28dab5747fcc0` (see the release-readiness record for run IDs). Later source changes require a fresh exact-head run. No live emergency workflow is enabled.

### Incident-feed persistence hardening

- Removed the browser `localStorage` last-good-data cache for incident records, including incident details and coordinates.
- Added a one-time removal of the legacy `firewatch_incidents_cache_v1` key when the incident feed module loads.
- Failed incident-feed subscriptions now clear the in-memory incident list and return a generic `Incident feed unavailable` message rather than exposing raw provider exception details.
- Added tests for legacy cache removal, absence of new persistent writes, and generic error reporting.
- Firestore SDK in-memory offline snapshots may still be shown while the SDK reports an offline cache state; this is not a persistent application-managed browser cache.

### Additional client-side write paths and error disclosure

The hard-stop guard also covers:
- Station-alert creation.
- Nearby-facility cache writes.
- Personal emergency-contact add, update and delete operations.

Dispatch, vehicle, station and emergency-service feed subscriptions now return generic user-facing errors instead of forwarding raw provider exception messages. These protections are exercised with synthetic fixtures and mocked Firebase dependencies where applicable.
