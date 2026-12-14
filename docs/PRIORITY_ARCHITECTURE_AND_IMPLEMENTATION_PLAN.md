# FireBuddy — Priority Architecture Upgrade

**Status:** Architecture contracts and policy-level foundations added on a draft branch. This is not a production deployment or approval for emergency operations.

## Target architecture

```mermaid
flowchart TB
  U[Operators / staff / administrators] --> P[Presentation: authenticated screens and dashboard]
  P --> A[Application services: typed requests, validation, error envelopes]
  A --> T[Trusted backend functions]
  T --> S[Security layer: token/session, membership, RBAC, org/station scope, App Check]
  S --> D[Domain services: incident lifecycle, dispatch orchestration, vehicle and membership]
  D --> DB[Authoritative data: Firestore records + append-only event history]
  D --> X[Approved external integrations]
  T --> AU[Audit events]
  DB --> R[Reliability: health, recovery, reconciliation, provenance]
  X --> R
  Q[Separate quality layer: unit, component, auth, rules, integration, browser, accessibility, recovery] -. gates .-> T
  Q -. gates .-> D
```

## Connection semantics

| Connection | Meaning | Required control |
|---|---|---|
| Presentation → application service | Typed request | No direct protected writes |
| Application service → trusted backend | Authenticated request | Server validation and request ID |
| Trusted backend → security | Internal authorization decision | Verified token, revocation, App Check, membership |
| Backend → authoritative data | Read or authorized write | Tenant/station scope and transaction |
| Backend → external provider | External API request | Server-held secret, allowlist, timeout, audit |
| Domain service → audit | Audit event | Append-only record, no sensitive payload |
| Reliability → backend/provider | Health and reconciliation | Verified source and timestamp |
| Quality layer → release | Test and security gates | Exact-head checks and approval |

## Priority implementation register

### P1 — Security and identity architecture
- Authentication/session verification, revocation, staff membership lookup, RBAC, organisation isolation, station scope, App Check, validation and audit.
- Added a policy-level permission matrix for viewer, responder, dispatcher and admin, with fail-closed organisation/station checks.
- Existing read-only Cloud Functions already verify Firebase ID tokens, revocation and disabled-user state, resolve canonical staff membership server-side, derive organisation/station scope from Admin Firestore records, and apply the configured App Check policy. The new browser-independent permission matrix is a policy reference only; the read-only backend remains the enforced boundary. No write callable is enabled.

### P2 — Backend service architecture
- Added typed incident, dispatch, membership and audit service ports with standard success/failure envelopes and request metadata.
- Protected writes must be implemented in trusted server functions.
- No live mutation service is registered by this change.

### P3 — Incident lifecycle management
- Added a versioned incident transition policy and event shape. State and event share a resulting version; stale writes fail.
- Added conservative duplicate-candidate key generation and a server-only transactional candidate/review service.
- Added gated callable endpoints for candidate creation, pending-queue listing and human review. They verify Firebase token revocation and disabled-user state, resolve the unique canonical membership, enforce dispatcher/admin roles, derive organization/station scope server-side, and require App Check outside the emulator.
- The duplicate-review endpoints are disabled by default unless `FIREBUDDY_DUPLICATE_REVIEW_ENABLED=true` is explicitly set. Candidate queue responses are allowlisted; dispatcher results are station-scoped and administrator results are organization-scoped. Human review requires a reason and writes candidate/review/audit records transactionally. Neither incident is merged, closed, suppressed or dispatched.
- Target-staff assignment verifies canonical UID, active membership, organisation, role and target station inside the transaction. Incident and dispatch mutation callables remain unexported.

### P4 — Dispatch consistency
- Added dispatch state/version checks, incident-version coupling and idempotency-key validation.
- Added a server-only transaction path for dispatch approval/cancellation, incident-version coupling, durable idempotency records, dispatch event history and audit append. It is not exported as a callable. Provider submission, outbox worker, bounded retry queue and provider reconciliation remain unimplemented; the existing dispatch provider remains inert.

### P5 — Reliability and recovery
- Added shared error taxonomy, retry classification/backoff policy and data freshness/provenance semantics.
- Added bounded timeout support to seven existing Firebase read-only callable clients; external provider and Supabase requests remain outside this coverage.
- Health types distinguish verified backend health from simulated demo status.
- **Not yet connected:** hosted live health probes, backup/restore, disaster-recovery exercise, offline cache strategy or reconciliation worker.

### P6 — Monitoring and observability
- Added a typed privacy-minimized structured logging boundary and Firebase Functions logger sink. Duplicate-review queue/create/review events emit allowlisted request ID, action, outcome, duration, dependency and normalized error code only; log failure cannot change command outcomes. No Cloud Logging dashboard, log-based metrics, alert routing or retention policy is configured.
- Log request IDs, action/resource type, outcome, duration, dependency and error code. Do not log passwords, tokens, service-account keys, caller contact details, precise personal location or unnecessary incident narratives.

### P7 — Testing architecture
- Added policy tests for security scope, incident transitions, dispatch versions/idempotency, reliability/provenance, duplicate candidate projection and review-role derivation.
- Added dashboard tests for viewer denial, dispatcher queue loading and the default-off backend feature gate.
- Added Firestore/Auth/Functions emulator integration coverage for scoped queue listing, callable candidate creation and human review, including the invariant that incident records remain unchanged. The feature flag is enabled only in the isolated emulator test process.
- Release matrix still requires exact-head component, emulator, browser, accessibility, failure/recovery and regression suites.

### P8 — Accessibility and interface improvements
- Added a permission-aware Duplicate Review dashboard panel, navigation item and client callable adapters. It obtains canonical staff context, hides review controls from viewer/responder roles, and requires a reason for each review decision.
- The UI displays only allowlisted candidate metadata and clearly states that candidates are advisory. Backend authorization remains authoritative; hidden controls are not authorization.
- Full authenticated route guards and other dispatch/SOS/caller service wiring remain outstanding. SOS/caller surfaces remain demo-only and privacy-minimized.
- Fire detection ingestion must remain separate from validated incident records. Incident views share one DTO. Mock data is explicitly synthetic.
- Firebase browser access remains restricted. Supabase remains paused/migration-only and is not a second authority.

### P9 — Documentation and architecture validation
- This document is the architecture reference and records implementation versus outstanding integration.
- Existing route matrix and route functions require a separate overlap review before consolidation; no route behavior was changed here.

## Data provenance contract

Every operationally relevant item must carry one of:
- `synthetic-demo`
- `external-provider`
- `verified-backend`
- `unavailable-or-stale`

Missing, stale or unverified inputs must be shown as unknown/unavailable, never silently downgraded to a low-risk state. Demo and verified backend data must not be merged without a visible source indicator.

## Required backend transaction patterns

### Incident command
1. Verify Firebase identity, session revocation and App Check.
2. Resolve active staff membership and organisation/station scope server-side.
3. Validate role, incident version, transition, reason and provenance.
4. In one Firestore transaction, compare current version, update current-state record and append the immutable event.
5. Write audit outcome and return a typed result.

### Dispatch command
1. Repeat identity and scope checks; do not trust a prior UI check.
2. Validate incident and dispatch versions, eligibility, state transition and idempotency key.
3. In one transaction, reserve the idempotency key and update related authoritative records.
4. Commit an outbox event; a server worker handles approved external calls with bounded retries.
5. Reconcile provider outcome and preserve immutable audit history. Never claim success before provider confirmation.

## Release and recovery gates
- Exact-head CI, typecheck, unit, component, emulator, integration, browser, accessibility and security checks pass.
- Backup restore is exercised and measured; RPO/RTO are documented.
- Health checks are real backend probes; demo health remains explicitly simulated.
- Monitoring/alert routing is tested without sensitive payloads.
- Tenant/station negative tests, audit immutability, idempotency replay and partial-failure recovery pass.
- Owner, privacy/security reviewer and qualified fire-safety professional approve any proposed pilot.

## Explicit non-claims
No production deployment or feature-flag activation was performed. The duplicate-review callables are source-exported but default-off; incident/dispatch mutation callables remain unexported. No external dispatch, SOS operation, hosted monitoring, backup restoration, real-device QA, trained fire prediction model or production emergency acceptance was performed. FireBuddy remains a demo/development project and must not be used for real emergencies.


## Transactional backend implementation foundation (follow-up)

Added a server-only command coordinator and Firebase Admin transaction adapter under `functions/src`. The coordinator performs incident version/provenance checks, status/classification/station-assignment policy, append-only incident event and audit writes in one transaction. Dispatch commands read the dispatch and incident together, enforce organisation/station scope and coupled versions, reserve idempotency keys, and append dispatch event/audit records atomically. Unit tests use an isolated in-memory transaction runner; the real Firestore adapter has build/typecheck coverage but still needs emulator transaction tests.

**Deliberately not activated:** the command coordinator is not imported/exported from `functions/src/index.ts`; no callable mutation endpoint is deployed. The adapter is not registered, and no external dispatch provider is called. Before activation, a security review must confirm the canonical staff membership resolver is used to construct the actor, the assignment target's membership is verified, event/audit collection rules and retention are reviewed, and emulator tests exercise the real Firestore transaction adapter. The current code is a server-side implementation foundation, not production authorization or operational acceptance.


## Visible system status panel

Added a dashboard-wide system status panel. It explicitly labels the runtime as simulated, displayed records as synthetic/unverified, incident feed as unavailable, external dispatch and hosted monitoring as not connected, and backup restoration as not verified. The panel states that these are configuration/assurance indicators, not live health probes. It does not infer service health from Firebase configuration flags.
