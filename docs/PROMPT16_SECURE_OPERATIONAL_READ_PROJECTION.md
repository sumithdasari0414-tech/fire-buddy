# Prompt 16 — Secure operational read projection contract

## Endpoints

Both endpoints are Firebase callable Functions in `functions/src/index.ts`:

- `listAuthorizedIncidentSnapshots`
- `listAuthorizedDispatchSnapshots`

Both accept exactly:

```ts
interface OperationalReadPageRequest {
  pageSize?: number; // default 25; integer 1..50
  cursor?: string;   // opaque-in-practice document ID returned as nextCursor
}
```

The browser cannot provide collection names, organization IDs, station IDs, roles, UIDs, capabilities, Firestore paths, filters or arbitrary query expressions. Any additional request property is rejected.

Response:

```ts
interface OperationalReadPage<T> {
  items: T[];
  pageSize: number;
  hasMore: boolean;
  nextCursor: string | null;
}
```

## Incident snapshot

```ts
interface OperationalIncidentSnapshot {
  id: string;
  organizationId: string;
  stationId: string;
  version: number;
  status: string;
  provenance: 'verified-backend';
  schemaVersion?: number;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  createdAt?: string; // canonical ISO timestamp
  updatedAt?: string; // canonical ISO timestamp
}
```

## Dispatch snapshot

```ts
interface OperationalDispatchSnapshot {
  id: string;
  organizationId: string;
  stationId: string;
  incidentId: string;
  version: number;
  incidentVersion: number;
  status: 'draft' | 'pending-approval' | 'approved' | 'cancelled';
  provenance: 'verified-backend';
  createdAt?: string;
  updatedAt?: string;
}
```

A dispatch is returned only when its linked incident exists and has matching organization, station, trusted-writer provenance and exact `incidentVersion`. No responder UID, vehicle, route, precise location, caller contact, incident narrative, raw document, auth token or private membership data is returned.

## Authorization

1. Firebase ID token is verified with revocation checking and the Auth user is re-read for disabled/email verification state by the existing `FirebaseAdminStaffAuthAdapter` and `authenticateFirebaseStaffRequest`.
2. `resolveAuthenticatedStaffContext` and `FirebaseAdminStaffMembershipRepository` resolve exactly one canonical active membership. Zero, multiple, inactive, malformed or mismatched memberships fail closed.
3. The query scope is derived only from that membership:
   - dispatcher/responder/viewer: exact organization plus station IDs in the canonical membership;
   - admin: organization only, still requiring each returned record to carry a valid station ID and pass the existing `authorizeOperationalRequest` policy.
4. Every projected record is re-authorized with the existing `authorizeOperationalRequest`. No browser-provided role or scope value is used.
5. The existing department-intake capability policy is not invoked because these endpoints do not read department-owned unassigned SOS records. No department queue, capability bypass or central administrator path is added.

## Pagination and limits

- Default page size: 25.
- Maximum page size: 50.
- Firestore ordering: ascending document ID for stable, deterministic boundaries.
- Queries are constrained by organization and, for non-admin roles, `stationId in canonicalMembership.stationIds` (maximum 30).
- The server reads at most pageSize + 1 documents per page.
- `nextCursor` is the last scanned document ID in the returned window, not a caller-selected Firestore path.
- On the next request, the server re-reads the cursor document and verifies its organization and station scope before using its snapshot with `startAfter`. Cursor records are used only as ordering anchors and are never returned as data.
- Missing, deleted, malformed, cross-organization, cross-station and unassigned-SOS cursors are rejected.
- A cursor cannot expand query scope: every subsequent query is reconstructed from the newly authenticated canonical membership.
- The query does not use client-supplied filters or unrestricted collection scans.

## Citizen SOS protection

Unassigned citizen SOS reports have null organization/station ownership and `routingStatus: 'unassigned'`. The projection query requires a non-null organization match and a station-scoped record; the projector also explicitly excludes any `citizen_sos` record still marked unassigned. Dispatch projections additionally require a linked incident in the same authorized scope and exclude unassigned citizen SOS links. No GPS inference, department queue, automatic routing or capability grant is present.

## Command compatibility

- Incident snapshots expose canonical `id` and `version` for `executeAuthorizedIncidentCommand`.
- Dispatch snapshots expose canonical `id`, `version` and `incidentVersion` plus `incidentId` for `executeAuthorizedDispatchCommand`.
- Dispatch snapshots are omitted if the linked incident version does not match the dispatch's recorded `incidentVersion`.
- The existing command callables remain the only mutation boundary. Their role, scope, transition, version, idempotency, event and audit checks are not modified.
- A concurrent update after a snapshot is read remains safe: the command transaction rejects stale versions.

## Audit and observability

The endpoints use the existing privacy-minimized structured operational logger to record projection type, outcome, duration and Firestore dependency. They do not persist a separate per-page audit document. The existing logger schema does not include staff UID or organization/station fields; adding persistent read-audit identity/scope fields and defining retention requires an approved audit policy. No retention period is invented here.

## Firestore indexes

The index configuration adds organization/station/document-ID composite indexes for the incident and dispatch page queries. The organization-only admin query indexes are also declared.

## Verification

The emulator workflow compiles and runs `scripts/test-operational-read-projection-emulator.ts` against the actual Auth, Firestore and Functions emulators. It seeds synthetic identities, canonical memberships and synthetic operational records, then invokes the deployed callable exports. It exercises membership denial, scope isolation, unassigned SOS exclusion, cursor checks, page bounds, snapshot-to-command compatibility, stale-version rejection and existing command audit writes.

The Functions unit test suite also runs `functions/test/operationalReadProjection.test.cjs`. Emulator results are only claimed after the CI workflow completes successfully.
