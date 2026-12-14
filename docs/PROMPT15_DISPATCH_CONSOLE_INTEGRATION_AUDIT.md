# Prompt 15 — Dispatch Console integration audit

- Status: blocked pending backend read-contract and record-model alignment.
- Dependency: PR #31, `chatgpt/trusted-sos-intake-authorization`.
- Audited source commit: `11cba87755d3c53f9ccbebf9660e4f61e6e4dd7a`.
- Scope: repository inspection only. No runtime code, production data, Firebase rules, or deployments changed.

## Executive finding

The existing Dispatch Console must not be connected to the existing mutation callables yet. The callables exist and enforce server-side staff identity/membership, but the current browser console and dispatch data model are legacy/demo-shaped. The secure read APIs do not yet provide a bounded dispatch/incident list or the version and ownership fields required to issue safe commands. The old browser Firestore paths are explicitly blocked by the fail-closed rules and the client write guard.

A client-only workaround, direct Firestore read/write, guessed versions, or fabricated canonical fields would bypass the security architecture. No such workaround was added.

## Component-to-backend integration map

| Existing component/module | Current behavior at audited HEAD | Integration disposition |
| --- | --- | --- |
| `src/pages/Index.tsx` | Routes the `dispatch` tab to `DispatcherConsole`; also mounts overview, incident, map, vehicle and station panels. | Reuse existing route; no second console. |
| `src/components/dashboard/DispatcherConsole.tsx` | Renders `DemoFeatureUnavailable`; no selection, approval, cancellation or assignment handlers. | Preserve disabled state until trusted read contracts are available. |
| `src/components/dashboard/IncidentPanel.tsx` | Uses `useIncidents`; selected incident details and sources are displayed. | Reuse after a trusted incident page/detail projection exists. |
| `src/components/dashboard/LifecycleControls.tsx` | Read-only lifecycle display; explicitly no writes. | Do not wire until canonical versioned incident detail is supplied. |
| `src/components/dashboard/IncidentMap.tsx` / `LiveGoogleMap.tsx` | Map preview; LiveGoogleMap states no incident/station/vehicle/route feed is connected. | No dispatch map integration currently exists. |
| `src/components/dashboard/VehicleTracker.tsx` | Explicitly unavailable demo state. | No vehicle UI currently consumes canonical operational records. |
| `src/hooks/useIncidents.ts` + `src/repositories/incidentRepository.ts` | Incident list adapter is deliberately unavailable and fails closed. | Requires bounded, authorized server-side list projection. |
| `src/hooks/useDispatches.ts` + `src/integrations/firebase/dispatches.ts` | Dispatch hook subscribes directly to Firestore `dispatches`; legacy mapper and mutation functions use browser Firestore. | Not usable under current deny-all rules; direct writes are guarded. |
| `src/hooks/useStations.ts`, `useVehicles.ts` | Legacy Firestore subscriptions. | Not usable as protected operational feeds under current rules. |
| `src/integrations/firebase/*Summary.ts` | Individual callable wrappers for incident, dispatch, station and vehicle summaries. | Reuse as single-resource detail only; not list feeds or command snapshots. |
| `src/services/dispatchService.ts` | External fire-service provider is deliberately unconfigured. | Keep inert; no external dispatch. |

## Existing backend callable contracts

All callable names below are exported in `functions/src/index.ts` at the audited commit.

### Read-only projections

- `getMyStaffContext()` — derives the caller from Firebase Auth and returns the caller's canonical active staff context.
- `getAuthorizedIncidentSummary({ incidentId })` — returns a privacy-minimized incident summary.
- `getAuthorizedDispatchSummary({ dispatchId })` — returns only `{ id, status, createdAt? }`.
- `getAuthorizedStationSummary({ stationId })` — one authorized station summary.
- `getAuthorizedVehicleSummary({ vehicleId })` — one authorized vehicle summary.

These are per-resource lookups, not a paginated dispatch/incident/station/vehicle feed. In particular, the dispatch summary does not return `version`, `incidentVersion`, `organizationId`, `stationId`, `incidentId`, provenance, assignment or vehicle references. The incident summary also omits version and ownership.

### Mutation commands

- `executeAuthorizedDispatchCommand({ dispatchId, expectedDispatchVersion, expectedIncidentVersion, action, reason, idempotencyKey })`
  - Supported actions: `request-approval`, `approve`, `cancel`.
  - Success response: `{ dispatchId, version, status: 'committed' }`.
  - Server maps domain failures to callable errors, including permission denial, not found, conflict/aborted and invalid transition.
  - The transaction checks canonical actor, organization/station resource scope, verified-backend provenance, both expected versions, linked incident scope and durable idempotency; it creates dispatch event and audit records atomically.
- `executeAuthorizedIncidentCommand({ incidentId, expectedVersion, action, reason, targetStationId?, assigneeUid?, severity?, severityProvenance?, evidenceReference? })`
  - Supported actions: `verify`, `assign`, `contain`, `close`, `reopen`, `classify`.
  - Assignment requires a target station and assignee UID; the transaction checks station organization and exactly one canonical active target staff membership with matching station scope.
  - Success response: `{ incidentId, version, status: 'committed' }`.
  - The transaction writes incident events and audit records atomically.

The command service is constructed with `FirebaseAdminCommandTransactionRunner` and invoked by both exported callables. Server identity is resolved from the verified Firebase request and canonical membership; request-body role, organization and station values are not trusted. App Check follows the existing environment policy.

### Backend contract inconsistencies requiring review

- `TRANSACTIONAL_COMMANDS_CAPABILITIES` in `functions/src/transactionalOperationalCommands.ts` still says the Firestore adapter is disconnected and mutation callables are not exported. This is stale relative to the actual `functions/src/index.ts` wiring and must be reconciled before relying on that capability constant as an architecture assertion.
- The module header comment in `transactionalOperationalCommands.ts` also says it is not exported from the Functions index, which is stale.
- The dispatch command transitions dispatch status and writes dispatch/audit events, but it does not update vehicle assignment/status or the linked incident lifecycle. The UI must not imply those records changed when the callable only returns a committed dispatch version.
- The dispatch command supports request-approval/approve/cancel, not reject or complete. Do not map legacy reject/complete buttons onto unrelated command actions.
- There is no callable to create a canonical dispatch record. `request-approval` operates on an existing canonical dispatch record.

## Canonical data mismatch

The legacy browser mapper in `src/integrations/firebase/dispatches.ts` reads fields such as `incident id`, `station id`, `vehicle id`, `pending_approval`, and `history`. The transactional command service instead requires canonical `dispatches/{id}` and linked `incidents/{id}` records with:

- `organizationId` and `stationId` scope,
- `provenance: 'verified-backend'`,
- `version` and `incidentVersion`,
- `incidentId` and canonical status values.

The existing public dispatch summary intentionally omits those fields. The existing legacy UI record cannot be safely converted into a command request by inference.

## Security boundaries verified from source

- `firestore.rules` denies all browser reads and writes, including incidents, dispatches, stations, vehicles and audit logs.
- `src/integrations/firebase/demoSafety.ts` makes legacy operational writes throw unconditionally.
- `src/repositories/incidentRepository.ts` uses an unavailable fail-closed adapter; it does not fall back to browser Firestore or fabricated data.
- Citizen SOS intake in PR #31 preserves `organizationId: null`, `stationId: null`, and `routingStatus: 'unassigned'`. No department/station feed or queue exposes these reports.
- The existing `useStationAssignment.ts` helper contains nearest-station alert creation logic. It must not be used as a jurisdiction resolver or invoked for unassigned citizen SOS. Prompt 15 does not activate or extend it.
- No staff capability grants, production records, rules, dispatches, notifications, calls or deployments were changed.

## Required prerequisites before safe UI integration

1. Approve and implement a bounded, paginated server-side dispatch feed that returns a minimal command snapshot with dispatch ID, linked incident ID, organization/station scope, current dispatch and incident versions, canonical statuses and only approved display fields. It must exclude unassigned citizen SOS.
2. Implement a corresponding bounded incident feed/detail contract with the version and authorized scope fields required for incident commands. Preserve privacy minimization and station/organization authorization.
3. Define and test canonical dispatch creation and station/vehicle reference validation. The current command service cannot create dispatches and does not manage vehicle assignment consistency.
4. Reconcile the stale command capability constant/comments with actual exports and transaction adapter wiring.
5. Add emulator integration tests for the actual callable boundary: authenticated canonical membership, cross-organization/station denial, version conflicts, idempotent replay, assignment target validation, and atomic event/audit writes.
6. Only then connect the existing `DispatcherConsole`, incident details, map and vehicle views to the authorized read/command adapters, with confirmation, in-flight duplicate prevention and server-result-driven refresh.

## Verification performed

- Inspected PR #31 metadata and patch at exact HEAD `11cba87755d3c53f9ccbebf9660e4f61e6e4dd7a`.
- Inspected the existing dispatch console, incident panel, lifecycle controls, map, vehicle tracker, hooks, repository boundary, Firebase client modules, Firestore rules, callable exports, transaction service and Admin transaction runner.
- No code tests were run because this audit made no runtime code changes.
- No callable was invoked; no live Firebase data was read or mutated.
- No production deployment, external emergency action, merge or PR #31 modification occurred.

## Disposition

Prompt 15 is **not complete**. A safe UI-to-command integration cannot be claimed until the protected list/snapshot contracts and canonical data alignment above exist. Keep this dependent work draft and based on PR #31; do not merge it before PR #31 review and the prerequisites are completed.
