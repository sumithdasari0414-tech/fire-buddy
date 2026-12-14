# FireBuddy architecture review and gap register

**Reviewed application-code head:** `04f7eae48463225566684db9fac2a144b8930c03`  
**Review date:** 2026-12-14  
**Scope:** repository architecture and code evidence only. No hosted resources were changed.  
**Operating mode:** non-operational prototype; synthetic data only.

## 1. Executive assessment

The repository has a substantial frontend, a fail-closed Firestore browser boundary, Firebase Admin authentication and membership resolution, App-Check-protected read-only callable projections, audit primitives, and automated security/build checks.

The architecture is not yet a production operational system. In particular, the dashboard's legacy data paths and the newer trusted backend projections are not yet a single coherent data-access architecture. The backend does not expose a complete, paginated incident-feed query contract. The incident hook has now been moved behind a typed repository interface whose active adapter fails closed; it no longer attempts a direct browser Firestore subscription. This removes the incompatible browser read path, but it also means the incident feed remains unavailable until a tested demo adapter or trusted backend adapter is supplied. This is a known integration gap, not a reason to weaken the rules.

The correct next step is to converge the UI on explicit repository/service interfaces and trusted backend read contracts, while keeping all state-changing emergency operations disabled.

## 2. Current architecture evidenced in code

### Presentation layer
- React/Vite dashboard and operational panels.
- Firebase client initialization is environment-gated; hosted Firebase requires an explicit staging opt-in.
- The public demo is expected to use synthetic/demo data and unavailable-state messaging rather than imply live emergency readiness.
- The shared incident hook now reads through a typed application repository interface, shares one bounded request across subscribers, clears the legacy persistent incident cache, preserves stale/live provenance, and sanitizes errors. The active adapter is intentionally unavailable until a trusted list endpoint or reviewed demo adapter exists.

### Trusted Firebase backend
- Firebase Admin authentication verifies token revocation, re-reads the Auth user, rejects disabled/anonymous/unverified identities, and currently permits only the reviewed email/password provider.
- Canonical membership resolution rejects malformed UIDs and missing, ambiguous, malformed, or inactive membership data.
- Organization/station scope is derived from server-read membership and target records, not caller-supplied scope.
- Callable authorization centralizes authentication, membership, resource lookup, role and scope checks.
- Callable endpoints expose privacy-minimized read-only summaries for staff context, incidents, stations, vehicles, alerts, dispatches and incident sources.
- App Check is enforced outside the Firebase Functions emulator.
- No operational mutation callable is exported.

### Data and persistence
- Firestore browser rules deny all reads and writes, including unknown collections.
- Server-side Admin SDK access bypasses Firestore rules and therefore must enforce authorization in each trusted handler.
- Audit construction and atomic Firestore mutation/audit adapters exist, but no operational mutation callable is exposed.
- The incident list hook no longer uses the browser Firestore SDK. It calls a typed repository interface; the only active adapter currently fails closed with `not_configured`, so no staging incident feed is available yet.
- The current incident summary callable accepts one incident ID; it is not a paginated, filtered incident-feed endpoint.
- Dispatch submission has an intentionally unconfigured provider and fails rather than simulating acceptance.
- Supabase Edge Function policy code and tests exist in the repository, but hosted Supabase configuration and endpoint behavior are not verified here. Supabase remains outside this architecture-change scope.

## 3. Current-state architecture

```mermaid
flowchart TB
  U[Operator / staff user] --> UI[React dashboard and panels]
  UI --> DEMO[Demo data and unavailable states]
  UI --> REPO[Typed incident repository]
  REPO --> UNAVAILABLE[Fail-closed adapter: no trusted list API yet]

  UI --> CALL[Callable client boundary]
  CALL --> APP[Firebase callable functions]
  APP --> APPCHECK[App Check]
  APP --> AUTH[Firebase Admin token verification]
  AUTH --> MEMBER[Canonical staff membership]
  MEMBER --> SCOPE[Server-derived org / station / resource scope]
  SCOPE --> READ[Privacy-minimized read projections]
  READ --> FS

  APP --> AUDIT[Server-side audit primitives]
  APP -. no operational mutation callable .-> HOLD[Operational writes disabled]

  EXT[External providers] -. reviewed proxy only / not operationally enabled .-> PROXY[Provider functions]
  OBS[CI, emulator tests, browser smoke, dependency and secret scans]
```

The dotted direct-browser incident path is shown because it exists in the client code; it is not a supported authorized staging read path under the current rules.

## 4. Target architecture to converge toward

```mermaid
flowchart TB
  U[Operator / staff user] --> UI[React presentation layer]
  UI --> APPCLIENT[Typed application service interfaces]
  APPCLIENT --> DEMO[Demo repository: synthetic fixtures]
  APPCLIENT --> TRUST[Trusted backend client]

  TRUST --> FN[Firebase callable API]
  FN --> APPCHK[App Check validation]
  FN --> ID[Revocation-aware authentication]
  ID --> MEM[Canonical membership and active status]
  MEM --> AUTHZ[Role + organization + station + record authorization]
  AUTHZ --> QUERY[Bounded, paginated, privacy-minimized read queries]
  QUERY --> DB[(Firestore via Admin SDK)]

  FN --> AUDIT[Server-owned audit events]
  FN --> DENY[No operational mutations until separate approval]

  CI[Unit, contract, emulator, browser, security and accessibility tests] --> UI
  CI --> FN
  CI --> DB
  OPS[Owner-controlled staging operations] --> MON[Monitoring, backup and restore evidence]
```

The demo repository and trusted backend repository must implement the same typed application interface. The demo adapter returns clearly labelled synthetic data; the staging adapter calls authenticated backend projections. Components should not know which storage provider is underneath.

## 5. Prioritized gap register

| ID | Gap | Evidence / impact | Required change | Priority |
|---|---|---|---|---|
| A-01 | Incident repository has no usable adapter yet | `src/hooks/useIncidents.ts` now depends on `src/repositories/incidentRepository.ts`; the active adapter returns `not_configured` and no direct browser Firestore read remains | Add a clearly labelled demo adapter with reviewed synthetic fixtures, then a separately tested bounded trusted read adapter for owner-approved staging | Critical |
| A-02 | No collection-level incident feed contract | Current callable reads one incident by ID | Design a cursor-paginated, bounded, filter-allowlisted incident-list projection with server-side authorization and privacy minimization; add contract and emulator tests before wiring UI | Critical |
| A-03 | UI components may depend on provider-specific data access | Legacy Firebase hooks and newer callable contracts coexist | Centralize access behind typed domain repositories; prohibit direct SDK access from presentation components | High |
| A-04 | Multi-organization membership policy unresolved | Resolver fails closed if a UID has multiple memberships | Owner must decide organization selection and station assignment semantics; do not choose the first membership | Critical |
| A-05 | Incident lifecycle is read-only | No operational mutation callable is exported | Keep writes disabled; document lifecycle state machine and invariants as a design artifact only until separate safety/security approval | Critical |
| A-06 | Dispatch provider is intentionally unconfigured | `dispatchService.ts` fails closed when no provider is registered | Preserve inert provider; add contract tests for rejection and never represent a local result as external acceptance | Critical |
| A-07 | External provider proxies need environment and cost controls | Supabase source contains provider proxy functions; hosted deployment is unverified | Verify isolated staging identity, quotas, per-user limits, secret isolation and provider failure behaviour before any activation | High |
| A-08 | Recovery and monitoring are plans, not verified operations | Acceptance document states no hosted backup, restore or alert route has been verified | Keep owner-run staging restore drill and alert-routing evidence as release blockers | High |
| A-09 | Accessibility and physical-device evidence is incomplete | Browser automation is not physical-device QA | Add automated accessibility checks, keyboard workflows and owner-run real-device verification | High |
| A-10 | Architecture documentation is fragmented | Security, ownership, operations and release documents describe separate concerns | Use this register as the cross-layer index and link it from README and release tracker | Medium |

## 6. Required application-service boundary

The presentation layer should depend on interfaces such as:

- `IncidentRepository`: list a bounded page, read a redacted detail, expose freshness/provenance and return typed unavailable/permission errors.
- `StationRepository`: read only the fields allowed by the caller's verified scope.
- `VehicleRepository`: expose non-sensitive directory summaries only; no live responder location or telemetry in the public demo.
- `DispatchRepository`: read-only summary in the current release; submission remains unavailable.
- `OperationalStatusRepository`: report whether a source is demo, staging, unavailable, stale or server-confirmed.

Each interface should have:
1. A demo adapter backed only by synthetic fixtures.
2. A trusted-backend adapter that calls the relevant callable API.
3. Contract tests that run against both adapters.
4. Explicit error and provenance types; never turn permission denial into an empty successful result.

Do not add a browser Firestore fallback when a callable fails. That would bypass the intended boundary and conceal authorization failures.

## 7. Data contract and freshness requirements

Every dashboard data response should communicate:
- `source`: `demo`, `trusted_backend`, or `external_provider`.
- `freshness`: `live`, `stale`, `loading`, or `unavailable`.
- `observedAt`: server/provider observation time where available.
- `schemaVersion`: contract version.
- A bounded result set and opaque pagination cursor for list operations.

A cached response must never be labelled live solely because the browser is online. Permission failures must remain explicit errors and must not trigger unbounded retry loops.

## 8. Security invariants

- Browser clients never write operational Firestore records or audit events.
- The browser never supplies trusted UID, role, organization, station, actor, approval, or ownership fields.
- Admin SDK handlers independently authenticate and authorize every request.
- Membership ambiguity and unknown policy states fail closed.
- App Check is required for deployed callable endpoints.
- Read projections return only the minimum fields required for the authorized UI.
- External side effects require a separately reviewed server-side outbox/idempotency design; Firestore transactions do not make third-party effects atomic.
- Demo fixtures are visibly synthetic and cannot be mistaken for live incident, dispatch or responder information.
- No live SOS, caller intake, dispatch, responder tracking or emergency notifications are enabled by this architecture review.

## 9. Implementation sequence

1. Introduce typed domain repository interfaces without changing runtime behavior.
2. Implement demo adapters and contract tests using synthetic fixtures.
3. Refactor dashboard hooks/components to consume the interfaces; remove direct Firestore SDK reads from presentation code.
4. Design and test a bounded, paginated incident-feed callable projection. Keep it read-only and privacy-minimized.
5. Implement the trusted-backend adapter behind explicit owner-controlled staging configuration; no public-demo opt-in.
6. Add contract tests for authorization denial, pagination bounds, stale data, unavailable backend and malformed responses.
7. Add accessibility and real-device QA evidence.
8. Complete owner-controlled staging, backup/restore, monitoring, privacy/security review and release sign-off as separate gates.

## 10. Exact-head verification

On PR #16 head `375342ba65138bcadb1efe6a5783f05894080a29`, all six workflow groups completed successfully:

- Core CI — success.
- Firestore/Auth emulator tests — success.
- Cross-browser smoke tests — success.
- Supabase Edge Function policy tests — success (repository verification only; no hosted Supabase changes).
- Dependency security audit — success.
- Full Git-history secret scan — success.

This verifies the current repository head against those automated checks. It does not prove hosted staging configuration, real-device QA, backup restoration, monitoring routes, external provider availability, or operational readiness.

## 11. Release boundary

This document is an architecture review and implementation plan, not permission to enable live emergency operations. Keep PR #16 draft, open, unmerged and undeployed until the documented owner-controlled acceptance gates are independently completed. No hosted Firebase/Supabase settings, credentials, billing, production data or deployments were changed during this review.


### Follow-up repository-boundary implementation

After the six successful workflow groups on `375342ba65138bcadb1efe6a5783f05894080a29`, the incident feed was refactored:
- Added `src/repositories/incidentRepository.ts` with a typed, bounded list contract and a fail-closed `not_configured` adapter.
- Reworked `src/hooks/useIncidents.ts` to use that interface, share a bounded request, preserve freshness status, and sanitize errors.
- Removed the browser Firestore `onSnapshot` subscription from the shared incident hook. No browser fallback is retained.
- Replaced the previous direct-Firestore hook tests with repository-boundary, unavailable-state, freshness, privacy and reload tests.
- Updated the README and this gap register to reflect the new boundary.

The latest application-code head for this refactor is `04f7eae48463225566684db9fac2a144b8930c03`. Its six workflow groups were launched; at the time of this documentation update, the full-history secret scan had passed and the remaining five groups were still running. Do not treat the refactor as fully verified until all applicable checks finish successfully. A subsequent README-only commit does not change application code.
