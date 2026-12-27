# FireBuddy feature-completion tracker

**Baseline:** PR #45 head `03c84ca3aaca8e1a3dcac60140b98f50dfaa665d`  
**Feature branch:** `chatgpt/feature-completion-phase-1`  
**Status:** phased implementation; not a production-readiness or operational approval.

## Delivery rule

A feature is complete only when its user interface, trusted backend contract, authorization, data provenance, failure states, tests, observability and owner-controlled configuration are all evidenced. A panel or mock record alone is not a completed feature. No AI component may dispatch, assign jurisdiction, issue evacuation instructions, or replace a certified alarm or qualified human decision.

## Feature inventory

| Feature | Current evidence | Remaining completion work |
|---|---|---|
| Citizen portal | **Phase 1 UI implemented** at `/citizen`; public information only | Add approved citizen identity and reporting/status workflow only after staging and policy acceptance |
| SOS intake | Backend callable foundation and report-only form exist; default-off | Validate on isolated staging, abuse/retention controls, authorized owner acceptance |
| Citizen location | Geolocation and provenance contracts exist | Consent UX, precision minimization, staging/device testing |
| Evidence upload | Not operationally integrated | Storage authorization, malware/content validation, size limits, retention and access audit |
| Citizen incident status | Owner-only status callable, client wrapper and cross-citizen denial tests implemented in PR #47 | Add status UI and verify in isolated staging; no hosted deployment |
| Command centre | PR #47 adds a Firebase Admin paginated incident-feed callable, canonical organization/station scoping, privacy-minimized DTO, cursor validation and client hook; dashboard remains unconnected | Add authenticated read-only dashboard UI, freshness display and route protection; verify in isolated staging |
| Fire detection | Randomized visual simulation only | Approved sensor/camera adapter, signed provenance, validation and qualified human verification |
| Building risk intelligence | Explainable synthetic rules prototype | Building registry, source-labelled observations, owner-authorized telemetry, maintenance workflow, external validation |
| Duplicate incident review | Backend foundation and review UI | Staging validation, reviewer role policy, conflict and audit integration |
| Incident management | Typed models and lifecycle foundation | Canonical creation, transition policy, evidence, closure and complete server-authorized feed |
| Dispatch console | Intentionally unavailable UI; transactional backend foundation | Approved creator/requester/approver policy, rejection and lifecycle semantics, staging E2E |
| Station management | Summary contracts and demo/read UI | Canonical station registry, tenant scoping, authorized CRUD, readiness/freshness validation |
| Vehicle/fleet management | Summary contracts; live tracking disabled | Ownership, availability, assignment policy, telemetry consent and staging validation |
| Caller tracking | Disabled | Explicit legal/privacy basis, necessity, consent, access policy, retention and independent review |
| Maps and incident geospatial view | Preview UI and coordinate validation | Trusted feed, source/freshness display, privacy-safe precision and verified map provider |
| Route matrix / ETA | Supabase Edge Function source exists | Canonical auth, provider project access, quota, timeout/fallback tests and owner-configured staging |
| Nearby emergency services | Supabase Edge Function source exists | Provider verification, data freshness, geographic bounds and staging tests |
| Emergency chat | Deliberately unavailable | Do not implement unqualified emergency advice; any future service requires staffed, governed, audited operator workflow |
| Notifications | Synthetic notification UI only | Approved recipients, outbox, provider adapters, delivery acknowledgements, retries and consent |
| Staff access | Canonical membership and authorization foundation | Capability grant/revoke policy, dual control, expiry, review and route-level integration |
| Authentication | Firebase trusted backend foundation | Distinct citizen/staff journeys, route guards and staging identity tests |
| Audit history | Transactional audit primitives and tests | Append-only enforcement, retention, read authorization and independent verification |
| Translation | Supabase Edge Function source and language selector | Canonical membership, handler tests, provider access, content quality review and staging |
| Fire hotspot/context feed | NASA FIRMS Edge Function source | Authorized project access, source freshness, geographic validation and clear distinction from confirmed incidents |
| Safety guide | General information panel | Translation/accessibility review and qualified content review; never claim building-specific advice |
| Emergency contacts | Demo panel / disabled contact actions | Consent, encryption, access minimization and explicit user-controlled management |
| System health | UI and reliability contracts | Hosted probes, metrics, alerts, on-call ownership and tested notification delivery |
| Backup and disaster recovery | Runbooks/checklists | Owner-run backup, isolated restore, measured RPO/RTO and evidence |
| Reporting and analytics | Partial dashboard statistics | Trusted source definitions, privacy-safe aggregates, export authorization and data-quality metadata |
| Mobile and accessibility | Responsive UI foundations | Real-device matrix, keyboard/screen-reader audit and low-bandwidth testing |

## Phase 1 implementation evidence

- Added a separate `/citizen` route.
- Added an information-only citizen page with general safety guidance.
- Explicitly states that this build does not accept SOS reports, track callers, notify responders or provide site-specific instructions.
- Links back to the existing command-centre demo.
- Added tests that reject accidental SOS, chat, caller tracking or report controls on the public page.

These changes are repository code only. They do not connect to or modify Firebase, Supabase, emergency providers, SMS, phone or responder systems.

## Execution sequence

### Phase 1 — Portal separation and truthful feature states
1. Separate citizen information from command-centre demo.
2. Audit every dashboard panel against its backend/data source.
3. Remove misleading sample/live labels and placeholder metrics.
4. Add feature-state contracts: demo, disabled, read-only, staging-only, or externally verified.
5. Test route navigation, accessibility and safe unavailable states.

### Phase 2 — Read-only operational data vertical slice
1. Build bounded cursor-paginated incident projection.
2. Integrate typed repository adapter behind explicit staging configuration.
3. Add station, vehicle and incident projections with tenant/station isolation.
4. Add freshness, provenance and stale/unavailable states.
5. Verify negative authorization cases in emulators and isolated staging.

### Phase 3 — Citizen and prevention workflows
1. Add consent-based citizen report/status workflows only after approved staging policy.
2. Add building registry and synthetic-to-staging data contract.
3. Add human-owned prevention cases and maintenance evidence.
4. Add duplicate review and audit projections.
5. Keep AI outputs advisory and non-operational.

### Phase 4 — Dispatch and communications
1. Obtain approved dispatch role/capability policy.
2. Implement canonical dispatch creation, rejection, responder lifecycle and vehicle assignment.
3. Add a durable idempotent outbox and provider adapters.
4. Add operator-controlled notifications and acknowledgement.
5. Verify all actions against staging and independent reviewers.

### Phase 5 — Provider, AI and operational assurance
1. Resolve Firebase/Supabase project ownership and remove architectural ambiguity.
2. Verify mapping, weather/context, FIRMS, translation and notification providers.
3. Validate building risk model only with qualified labelled data and independent evaluation.
4. Run backup/restore, monitoring, failure recovery and real-device tests.
5. Obtain privacy, security and emergency-response sign-offs.

## Current hard gates

- Firebase production project `fire-buddy-f33c5` is not a staging target.
- Connected Supabase account currently lists no projects; both candidate project lookups previously returned permission denied.
- Repository source contains two different Supabase project IDs; owner confirmation is required.
- Dispatch policy, retention, capability grant/revoke, caller tracking, and provider activation need explicit documented approval.
- Independent security and emergency-response reviews cannot be self-certified by code or CI.

## Definition of done

A feature may be marked complete only when:
- The intended user journey exists and is accessible.
- Every read/write uses the authoritative backend and server-derived scope.
- Authentication, authorization, validation, idempotency, abuse controls and audit are tested.
- Source, freshness, provenance and error states are visible.
- Automated checks pass on the exact commit.
- Hosted behavior is verified in isolated staging where relevant.
- External owners/reviewers sign off where required.

No feature is considered operational merely because its panel renders or its repository tests pass.


## PR #47 verification update — 2026-12-27

- The trusted incident-feed repository/callable and typed client hook are implemented on branch `chatgpt/tasks101-150-readonly-feed`.
- Station users are constrained to canonical station IDs; all users are constrained to canonical organization scope. Unassigned records with null organization are excluded, and partially routed records with a station missing fail closed.
- Cursor anchors are re-read and validated against the same organization/station scope before pagination.
- Citizen status reads require an authenticated UID matching `createdByUid` on a `citizen_sos` record; responses use the existing minimal summary allowlist.
- Exact-head automated checks passed on commit `c786548a9543b649685c92dfb9af96861021fb9d`. The documentation update is repository-only and does not imply a deployment.
- The staff dashboard now has a separate read-only incident-feed panel backed by the trusted callable and typed hook. It exposes no assignment or dispatch actions and does not claim live source freshness. No live status, dispatch or notification workflow is enabled.


## PR #47 additional read-only UI and provenance evidence — 2026-12-27

- Added a separate staff-authorized incident feed tab backed by the trusted Firebase callable and typed feed hook.
- The panel supports bounded cursor pagination and explicit loading, empty, unavailable and error states. It never substitutes demo records and exposes no assignment, dispatch or mutation controls.
- The panel labels the server timestamp as query observation time, not source freshness. The current incident summary contract does not include a trusted source-update timestamp, so freshness is not claimed.
- Added prevention-case provenance/audit contracts and building-observation registry validation contracts. These remain domain contracts, not hosted persistence or a verified building registry.
- Added external context provenance/freshness contracts for map, weather and hotspot source metadata. Existing provider adapters are not yet wired to those contracts.
- Paginated station/vehicle directory repositories, disabled-by-default staff callables, cursor checks, DTO projections, indexes and query-contract tests are implemented in PR #47 against the proposed ownership model. They remain disabled pending owner-approved staging schema verification (tasks 123–124).


## Provider resilience and evidence-policy progress — 2026-12-27

- Routing, nearby-services and FIRMS adapters now share explicit provider failure classification for quota, timeout, unavailable and malformed responses; FIRMS detections carry a freshness classification relative to the requested lookback window.
- Added a Deno test suite for provider HTTP failure classes, malformed JSON, and fresh/stale/future/unknown timestamps. Exact-head workflow verification is pending.
- Added a server-side citizen evidence-upload policy contract with owner binding, explicit consent, media-type allowlist and 10 MiB maximum. This is not a Storage upload endpoint and does not create signed URLs or store evidence.


- Provider resilience classification and tests are now verified on PR #47: the Supabase Edge Function Deno type-check and provider resilience tests passed. This does not establish live provider credentials, hosted project access, or real-world provider freshness.


## Citizen consent and evidence contract update — 2026-12-27

- Citizen portal now contains a local-only consent preview with explicit no-location / approximate / precise choices and optional evidence consent. The UI explicitly states that choices are not recorded, no location is requested, no file is selected or uploaded, and no SOS is submitted.
- Component tests cover default-deny selections and local interaction.
- Evidence upload policy now includes runtime input validation and a server-generated storage-object descriptor; caller-controlled filenames and paths are rejected.
- Evidence remains disabled at the Storage boundary: no signed URL, object write, content scanning, retention or deletion job is enabled pending owner/privacy/security approval.


## Station and vehicle directory implementation — 2026-12-27

- Added server-side paginated directory repository and staff callables for stations and vehicles using the proposed canonical organization/station ownership model.
- Callables are disabled by default behind `FIREBUDDY_DIRECTORY_FEEDS_ENABLED`; they accept only pagination controls and derive all tenant/station scope from canonical staff membership.
- Added cursor authorization, DTO minimization, composite index definitions and repository tests.
- Added a reusable tested UI state shell for loading, empty, stale and unavailable directory states.
- Staging schema verification is still required before enabling these feeds. No directory endpoint is deployed or enabled.


## Latest exact-head status — 2026-12-27

- PR #47 exact head `68d227f8cc0d23dbaf08829de0dec4c92aba9df0` passed CI, dependency audit, full-history secret scan, Firestore emulator rules tests, Supabase Edge shared policy tests and browser smoke tests. The PR remains draft and unmerged.
- The provider outbox repository/state machine is now implemented and covered by synthetic tests. It remains inert: no worker, sender, callable or external provider action is enabled.
- Station/vehicle directory endpoints remain default-off until actual owner-controlled staging schema and indexes are verified.
- All hosted and production release gates remain unchanged.
