# FireBuddy — Phases A–E Engineering Completion Tracker

**Last updated:** 2026-12-13  
**Working branch:** `chatgpt/phase1-security-foundation`  
**Security foundation PR:** https://github.com/sumithdasari0414-tech/fire-buddy/pull/16  
**Release verdict:** NOT READY for production or real emergency operations.

This tracker is the source of truth for engineering completion. A task is complete only when its implementation, automated evidence, and required environment verification are recorded. A source file or a passing isolated test is not sufficient proof of operational readiness.

## 2026-12-13 Phase 1 continuation

**Working branch:** `chatgpt/phase1-security-foundation`
**Verified code head:** `5029a0d46fe2e02f21925554fe8724422c427c98`
**PR state:** draft, open, unmerged, undeployed.

### Additional repository-side hardening

- Public incident, station, vehicle and alert summary projections strip C0/C1 control characters from bounded display labels.
- Trusted callable resource IDs, organization/station scope identifiers, audit actor/entity IDs and audit details reject C0/C1 control characters.
- Incident-source labels strip C0/C1 controls; source IDs and URL destinations reject them.
- Browser-side Firestore document ID validation matches the trusted callable's C0/C1 rejection policy.
- Client response contracts now reject C0/C1 controls in incident, station, vehicle, alert, dispatch and staff-context identifiers/labels; incident-source response identity, source IDs, names and URLs receive equivalent validation.
- Added synthetic regression coverage for the new validation boundaries across server projections, client response parsers, membership and authorization scope, callable input, audit construction and incident-source metadata.
- All six workflow groups passed on exact head `5029a0d46fe2e02f21925554fe8724422c427c98`: Core CI (all eight jobs, including unit tests, TypeScript build/typecheck, ESLint, trusted backend typecheck, Firebase Functions runtime build, production dependency audit and bundle budget), Firestore rules emulator tests, cross-browser smoke tests (Chromium desktop/mobile, Firefox desktop, WebKit desktop/mobile), Supabase Edge Function policy tests (verification only; no Supabase source edits), dependency security audit and full Git-history secret scan. Browser run: `49127691734`; CI: `49127691745`; Firestore emulator: `49127691866`; Supabase policy: `49127691758`; dependency audit: `49127691704`; history secret scan: `49127691862`.

### Remaining acceptance gates

- Re-run all six workflow groups after any subsequent code or documentation change that creates a new commit.
- Complete Phase B role-specific lifecycle integration tests using synthetic data.
- Complete Phase C idempotency, retry/backoff, dead-letter/outbox reconciliation, circuit-breaker and offline/reconnect acceptance.
- Complete Phase D accessibility, additional browser-engine and real-device QA.
- Owner-controlled App Check registration and staging configuration.
- Resolve staff multi-organization and station-assignment policy before operational UI integration.
- Verify staging data model and access paths.
- Complete backup/restore rehearsal, monitoring and alert routing.
- Independent privacy/security review and owner operational sign-off.
- PR #9 consolidation remains open/draft and must be reviewed separately. GitHub previously reported its branch diverged from `main`; re-check and resolve base-branch integration before merging. PR #16 remains stacked on the consolidation branch.

**Safety boundary:** No hosted Firebase/Supabase settings, credentials, billing, production data, deployments or live emergency workflows were changed. Firestore browser access remains deny-all. FireBuddy is not approved for real emergency operations.

## 2026-12-04 repository-side additions

- Removed the hard-coded Firebase project configuration from the browser source; Firebase and Supabase now require explicit staging-only build opt-in.
- Disabled caller identity/location, dispatch mutation, responder fleet/GPS, emergency-response recommendations, personal contact collection and staff administration in the public demo.
- Added configuration regression tests and browser checks for the disabled panels and absence of Firebase backend requests.
- Added desktop and mobile Chromium viewport E2E execution (16 demo-safety checks passed on the exact current head).\n- Added a Deno workflow that type-checks the shared Firebase authorization middleware, `firebase-roles`, and five Firebase-authenticated provider functions; shared claim-policy and request-body tests pass. It does not exercise live Firebase Admin token verification/revocation or hosted Edge Function behavior.
- Fixed an undefined default-role reference in `authorizeStaff` by using `STAFF_ROLES`; this is now covered by type-checking the actual middleware.
- Sanitized provider exception responses for NASA FIRMS, translation, routing and nearby-services functions to avoid echoing secret-bearing URLs.
- Made staff client claim-read failures fail closed by clearing role and vehicle claims in the UI state.
- Added compressed JavaScript budgets: 100 KiB gzip for the entry and 200 KiB gzip per chunk, enforced by CI.
- Updated backup/restore and observability runbooks. Hosted backups, restore drills, dashboards and alert routing remain owner/environment work.

## Phase A — Backend security and integrations

| Workstream | Current status | Acceptance evidence still required |
|---|---|---|
| Remove tracked root environment file | Implemented on consolidation branch | Merge after review; owner must rotate/revoke exposed credentials and coordinate Git-history cleanup |
| Ignore local environment files | Implemented on consolidation branch | Verify ignore behaviour on developer machines |
| Firestore least-privilege rules | Implemented on consolidation branch | Consolidated emulator workflow must pass; test every actual app workflow; owner deploys and verifies rules in the intended Firebase project |
| Firestore role assignment | Partial | Owner-controlled bootstrap; prevent role self-escalation; test revoked/expired tokens and disabled/unverified accounts |
| Supabase SOS table lockdown | Migration and disposable PostgreSQL check added | Consolidated migration workflow; owner applies migration to the correct hosted project and verifies grants, RLS, policies and Realtime state |
| SOS browser UI | Locked unavailable | Keep unavailable for this release; a future operational path requires separate identity, authorization, privacy and safety review |
| Firebase–Supabase identity bridge | Implemented in code for five protected Edge Functions | Verify valid, expired, revoked, anonymous, unverified and wrong-role tokens in dedicated Deno tests and isolated hosted staging; verify deployment configuration and claims mapping |
| Public demo backend isolation | Implemented in code | Firebase and Supabase require complete configuration plus `VITE_FIREBUDDY_BACKEND_ENV=staging`; verify default public build makes no backend requests and staging build targets only owner-confirmed staging projects |
| Edge Function access control | Implemented in code; not yet verified/deployed | Shared Firebase Admin middleware now verifies token revocation, verified email and role on routing, route-matrix, nearby-services, FIRMS and translation endpoints; app sends Firebase ID tokens. Exact-head tests and staging verification remain required |
| Provider abuse protection | Partial | Firestore-backed per-user/minute quotas and request-size limits added for those endpoints; provider timeouts, global/IP abuse controls, concurrency caps, cost alerts and staging monitoring remain |
| Secret management | Owner action required | Rotate any potentially exposed values; store replacement secrets only in provider secret stores; never commit them |
| Provider integrations | Partial | Contract tests, invalid-response tests, provider outage tests and owner-controlled credentials for Maps, FIRMS and translation providers |

### Edge Functions requiring explicit review

- `firebase-roles`
- `compute-route`
- `route-matrix`
- `nearby-emergency-services`
- `fetch-firms-fires`
- `translate-ui`

Do not treat the Supabase publishable key as proof of staff identity. Do not trust a role supplied in a request body. Provider keys must remain server-side. Rate limiting must use a durable/shared mechanism rather than process-local memory if it is intended to protect a distributed deployment.

### Phase A implementation notes

See `docs/PHASE_A_BACKEND_SECURITY_IMPLEMENTATION.md`. The shared middleware fails closed if Firebase Admin configuration or the rate-limit transaction is unavailable. Supabase `verify_jwt=false` is set only for the five endpoints that independently verify Firebase tokens. `firebase-roles` retains gateway JWT verification and validates the Firebase token in its request body. These configuration and code changes are not active until the owner deploys the updated Supabase project configuration and Edge Functions.

## Phase B — Core feature verification

The following feature areas exist in the source tree, but their complete end-to-end behaviour has not been accepted against a controlled Firebase/Supabase test environment.

- Incident ingestion, deduplication, verification, acknowledgement, assignment, escalation, rejection and closure.
- Role-specific access for viewer, responder, dispatcher and admin.
- Staff profiles, station membership, disabled accounts and verified-email requirements.
- Vehicle ownership, location reporting, stale GPS fixes, assignment, offline recovery and reconnect behaviour.
- Dispatch request, approval, rejection, cancellation, completion and duplicate prevention.
- Emergency-services directory: provider results, deduplication, caching, partial provider failure and stale data labelling.
- FIRMS ingestion: provider schema validation, acquisition timestamps, coordinates, confidence, duplicate suppression and provider outage handling.
- Route calculation and matrix: invalid coordinates, no-route outcomes, partial results, timeouts and quota exhaustion.
- Notifications and communications: provider identity, retries, delivery receipts, failure visibility and idempotency.
- Emergency contacts: per-user ownership, validation, read/update/delete boundaries and privacy.
- Audit trail: actor identity, append-only behaviour, required event coverage and surfaced write failures.

**Acceptance:** synthetic-data integration tests must exercise the complete lifecycle under each role. No real caller or incident data may be used for development acceptance.

## Phase C — Reliability and recovery

Not yet accepted. Implement and verify:

1. Idempotency keys for incident ingestion, dispatch requests and outbound notifications.
2. Transaction boundaries or compensating actions for multi-document lifecycle changes.
3. Bounded retries with exponential backoff and jitter.
4. Dead-letter handling, operator visibility and safe replay without duplicate effects.
5. Outbox processing with durable delivery state and reconciliation.
6. Provider timeouts, circuit breakers, concurrency caps and partial-failure behaviour.
7. Offline/reconnect handling for mobile clients and stale-location indicators.
8. Health/readiness checks and actionable structured logs.
9. Backup schedule, restore drill and recovery-point/recovery-time evidence.
10. Duplicate event and duplicate notification regression tests.

No recovery capability is complete merely because a retry helper exists; demonstrate recovery from injected failures in a disposable environment.

## Phase D — Frontend, accessibility and mobile QA

Demo-safety changes are included in the consolidation branch. Caller tracking, dispatch actions, fleet/GPS tracking, live emergency-response recommendations, personal contact collection and staff administration are now disabled in the public demo. Browser smoke tests cover these boundaries in Chromium desktop/mobile, Firefox desktop and WebKit desktop/mobile emulation; full UI acceptance remains outstanding.

- Test responsive layouts at narrow phone, large phone, tablet and desktop breakpoints.
- Verify navigation, forms, dialogs, maps, tables and status panels at touch-sized controls.
- Verify loading, empty, stale, permission-denied, offline and provider-error states.
- Ensure no dashboard metric implies live operational data when it is synthetic or unavailable.
- Verify keyboard navigation, visible focus, semantic labels, screen-reader announcements and contrast.
- Check map controls, geolocation permission denial, coordinate precision and stale GPS presentation.
- Test long translations, text scaling, orientation changes and reduced-motion preferences.
- Measure initial bundle, route-level loading, rendering and network request volume.
- Run browser E2E on Chromium and at least one additional engine where supported; repeat critical flows in mobile viewport emulation and on a real device.

## Phase E — Staging and production preparation

Repository preparation is not deployment approval.

### Staging entry criteria

- [ ] Consolidation PR merged only after exact-commit CI is green and owner review is complete.
- [ ] Separate staging Firebase and Supabase projects are identified.
- [ ] Owner rotates/revokes potentially exposed credentials and stores replacements in provider secret stores.
- [ ] Firestore rules deployed to staging and verified with role-based emulator/integration tests.
- [ ] Supabase migrations applied to staging and effective RLS/grants/Realtime settings independently inspected.
- [ ] Firebase/Supabase identity bridge deployed and tested with valid, expired, revoked and wrong-role tokens.
- [ ] Provider quotas, rate limits, monitoring and cost alerts configured.
- [ ] Synthetic-only staging dataset loaded; production data excluded.
- [ ] Browser/mobile E2E, accessibility, performance and recovery drills pass.
- [ ] Rollback and restore procedures rehearsed and documented.
- [ ] Product owner signs off on the non-operational scope and known limitations.

### Production entry criteria

- [ ] All staging entry criteria pass with evidence.
- [ ] Production Firebase/Supabase projects and environments are confirmed by the account owner.
- [ ] All secrets rotated, least-privilege and independently verified.
- [ ] Production rules and migrations reviewed against the exact release commit.
- [ ] Monitoring, alert routing, incident response ownership and on-call coverage exist.
- [ ] Backup and restore evidence is current.
- [ ] Security review and privacy/data-retention review are signed off.
- [ ] Controlled rollout, rollback trigger and release owner are documented.
- [ ] Any real emergency-service, telephony, dispatch or notification integration has separate provider authorization, operational testing and human procedures.

## 2026-12-04 repository-side additions

- Removed the hard-coded Firebase project configuration from the browser source; Firebase and Supabase now require explicit staging-only build opt-in.
- Disabled caller identity/location, dispatch mutation, responder fleet/GPS, emergency-response recommendations, personal contact collection and staff administration in the public demo.
- Added regression tests for Firebase/Supabase fail-closed configuration and browser checks for the disabled panels and absence of Firebase backend requests.
- Added desktop and mobile Chromium viewport E2E execution.
- Added compressed JavaScript budgets: 100 KiB gzip for the entry and 200 KiB gzip per chunk, enforced by CI.
- Updated backup/restore and observability runbooks. Hosted backups, restore drills, dashboards and alert routing remain owner/environment work.

## Exact-head verification — 2026-12-04

Reviewed code head: `d98d3f74edda73d8d802cf6f79833cfe0f0ae83d`. All five workflow groups passed: CI `47342971681`, Firestore emulator `47342971547`, Supabase migrations `47342971775`, browser demo-safety E2E `47342971537`, and Deno Edge Function typecheck/policy tests `47342971551`.

## Non-negotiable safety boundary

Until the above criteria are met, FireBuddy must remain a clearly labelled, non-operational demonstration. SOS intake, live caller tracking, real dispatch, responder mobilization and real emergency notifications must remain disabled. A passing build or test suite does not establish that the product is safe to operate in an emergency.


## Validation note
The exact consolidated head must pass its own CI and emulator workflows before any merge decision. Historical green runs from component branches are supporting evidence only.


## 2026-12-14 exact-head verification

The current PR #16 head `5029a0d46fe2e02f21925554fe8724422c427c98` passed all six workflow groups. The browser workflow executed the five configured projects (Chromium desktop/mobile, Firefox desktop, WebKit desktop/mobile). This verifies the code and browser matrix on that exact commit only; it does not establish hosted staging, real-device, accessibility audit, backup restoration, monitoring, or independent security acceptance. PR #16 remains draft/open/unmerged/undeployed.


## 2026-12-14 exact-head verification addendum

The tracker above records earlier evidence on code head `5029a0d46fe2e02f21925554fe8724422c427c98`. The subsequent documentation/workflow commits were initially awaiting validation. On 2026-12-14, all six GitHub Actions workflow groups completed successfully on the current PR #16 head `3d69813a2aa1c299b1025d959bb789af889475a3`:

- Core CI: success.
- Firestore rules emulator: success.
- Cross-browser smoke tests: success.
- Supabase Edge Function policy tests: success (verification only; no Supabase source edits or hosted calls).
- Dependency security audit: success.
- Full Git-history secret scan: success.

This supersedes the earlier statement that the later documentation/workflow commits had not yet been revalidated. It does not close the lifecycle, recovery, accessibility, real-device, hosted staging, App Check, backup/restore, monitoring, privacy/security review or owner sign-off gates. PR #16 remains draft, open, unmerged and undeployed; Firestore browser access remains deny-all and FireBuddy remains non-operational.
