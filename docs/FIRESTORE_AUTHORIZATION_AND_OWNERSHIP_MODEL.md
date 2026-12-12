# Firestore authorization and ownership model

**Status:** proposed security architecture; not deployed and not an authorization implementation.
**Current enforcement:** `firestore.rules` remains deny-all for browser clients.
**Data policy:** synthetic fixtures only until a separate owner-approved staging environment exists.

## 1. Security boundary

The browser is an untrusted presentation client. A Firebase custom claim, hidden button, route guard, document ID, or client-supplied actor field is not sufficient proof of record ownership.

Before any future operational API is enabled, the trusted server must:

1. Verify the Firebase ID token with signature, issuer, audience, expiry, and revocation checks.
2. Reject anonymous identities, disabled users, and unverified email identities where staff email verification is required.
3. Read the canonical staff membership from server-controlled Firestore data. Do not trust a client-supplied role, organization, station, vehicle, or actor UID.
4. Require an active membership and a recognized role. Unknown, missing, suspended, or stale membership fails closed.
5. Resolve the target record and its organization/station scope on the server, then apply the operation-specific permission below.
6. Validate allowed fields and lifecycle transitions; reject mass assignment and immutable-field changes.
7. Commit the state change and its audit event together in a Firestore transaction where both are Firestore writes. If an external side effect is ever authorized, use an idempotent outbox workflow and never claim that a Firestore transaction also committed the external operation.
8. Return only the minimum fields needed by the caller. Do not expose broad collection scans.

Firebase Admin SDK bypasses Firestore Security Rules. Every privileged server handler must implement this authorization independently. The current application has no approved trusted operational API, so this model does not grant access today.

## 2. Ownership data model

Every operational record must carry immutable server-assigned scope fields:

- `organizationId`: the owning fire-service organization/tenant.
- `stationId`: the station responsible for the record, where station-scoped.
- `createdByUid`: Firebase UID of the authenticated creator, set by the server rather than accepted from the request.
- `createdAt` and `updatedAt`: server timestamps.
- `schemaVersion`: explicit record schema version.

Proposed server-managed membership documents:

- `organizations/{organizationId}`: organization metadata and lifecycle state.
- `organizations/{organizationId}/staff/{uid}`: active/suspended membership, organization-scoped role, and optional allowed station IDs.
- `organizations/{organizationId}/stations/{stationId}`: station metadata.
- `organizations/{organizationId}/stations/{stationId}/members/{uid}`: explicit active station membership when station-scoped membership is required.

Membership and organization records are written only by a separately authorized administration service. Clients cannot create or edit their own role, organization membership, station membership, or suspension state.

Custom claims may contain only compact identity hints such as a coarse role and authorization version. The server must re-read canonical membership for every privileged operation; station membership must not be trusted from a long-lived token claim.

### Required record scope

| Collection | Required ownership fields | Additional constraints |
|---|---|---|
| incidents | organizationId, stationId | station assignment is server-controlled; source provenance remains separate from ownership |
| stations | organizationId | station ID is canonical; verification and operational status are server-maintained |
| vehicles | organizationId, stationId | vehicle assignment and device identity are server-controlled |
| alerts | organizationId, stationId, incidentId | must reference an incident in the same organization and station |
| dispatches | organizationId, stationId, incidentId | server verifies all references and permitted state transition |
| emergencyServices | organizationId or explicit public-cache classification | do not mix public directory data with private operational records |
| sources | organizationId where privately curated; otherwise explicit public-source classification | ingestion identity and provenance are server-controlled |
| auditLogs | organizationId, actorUid, entity scope | append-only; server-generated actor and timestamp; no client reads/writes by default |
| emergencyContacts / SOS | organizationId and subject ownership | disabled until separate privacy, consent, retention, and operational review |

Legacy records without a valid organization/station scope are quarantined from operational queries. Do not infer ownership from a display name, geographic proximity, client-supplied station label, or document ID.

## 3. Role and scope matrix

All permissions below are **proposed server API permissions**, not current Firestore client permissions.

| Operation | Viewer | Responder | Dispatcher | Organization admin |
|---|---:|---:|---:|---:|
| Read organization directory | limited | limited | limited | yes |
| Read station metadata | assigned stations | assigned stations | assigned stations | organization-wide |
| Read incidents | assigned station(s), redacted fields | assigned station(s) | assigned station(s) | organization-wide |
| Read assigned incident detail | if separately granted | assigned incidents | assigned station(s) | organization-wide |
| Submit incident report | no | proposed, validated intake only | proposed, validated intake only | yes |
| Change incident lifecycle | no | request permitted transitions for assigned incidents only | authorize only explicitly permitted transitions | oversight; no silent state rewrite |
| Create dispatch request | no | request only for assigned station/incident | yes, within assigned station(s) | organization-wide oversight |
| Approve/reject dispatch | no | no | yes, within assigned station(s) | emergency override only if separately specified and audited |
| Update vehicle telemetry | no | device-bound vehicle only through trusted ingestion | no manual arbitrary location edits | no manual arbitrary location edits |
| Manage station membership | no | no | no | yes, within own organization |
| Assign organization roles | no | no | no | yes, within own organization; separate re-authentication and audit required |
| Read audit events | no by default | no by default | scoped operational summaries only if approved | organization-scoped audit access |
| Write audit events | never | never | never | never; server only |

An organization admin is not a global platform administrator. No role may cross an organization boundary. Cross-station incident transfer must be an explicit server-side workflow that validates both stations, records the prior and new scope, and emits an immutable audit event.

## 4. Operation-specific invariants

### Incident reads and transitions
- A viewer/responder/dispatcher can access only records in an active organization and station membership scope.
- A responder's incident write path must verify active assignment and allowed transition from the current server-read state. A client cannot set `status`, `stationId`, `organizationId`, verification flags, severity provenance, audit fields, or dispatch outcome directly.
- Unknown or legacy lifecycle states are non-actionable until reconciled by an authorized server workflow.
- The current UI lifecycle controls remain read-only.

### Dispatch
- A dispatch request must reference an existing incident and station in the same organization. A vehicle, if present, must belong to that station and be eligible under server-validated state.
- Dispatcher authority is checked against the target station, not just a global dispatcher claim.
- Approve/reject operations re-read the dispatch and incident inside a transaction, validate the current state, and append an audit event. Replayed requests are rejected using a caller-scoped idempotency key.
- No external emergency-service handoff is implied by an internal dispatch record.

### Vehicles
- A vehicle telemetry identity is bound server-side to one vehicle and station. The client cannot choose a different vehicle ID, station ID, or assigned incident in a location update.
- Telemetry must be timestamped, bounded, replay-resistant, and auditable. Stale or malformed fixes are not treated as current location.
- Browser clients cannot directly write vehicle documents.

### Audit
- Actor UID, role, organization, station scope, timestamp, request ID, and target record are derived or validated by the server.
- Clients cannot submit audit actor identity or create, update, or delete audit documents.
- Audit failures block the associated privileged mutation or leave an explicit reconciliation state; they must never be reported as successful.

## 5. Firestore Rules strategy

The active rules remain:

- deny all client reads and writes for every collection and nested path;
- deny unknown collections by default;
- do not add broad role-based read rules;
- do not rely on UI checks or custom claims alone to establish station ownership.

A future rules change requires a separate reviewed implementation and emulator evidence for every collection, role, organization boundary, station boundary, nested collection, and mutation. If all operational access is mediated through trusted server APIs, keeping operational collections inaccessible to browsers is the preferred initial posture.

## 6. Required negative and positive tests before implementation

The current emulator suite tests the deny-all containment state. The following matrix is required before any access is restored:

- active member can read an in-scope record only through the approved API;
- inactive/suspended member is denied even with an otherwise valid token;
- same role in another station is denied;
- same role in another organization is denied;
- client cannot forge organizationId, stationId, createdByUid, role, assignment, verification, or audit actor;
- responder cannot approve dispatch or update an unassigned vehicle;
- dispatcher cannot approve a dispatch belonging to another station;
- organization admin cannot access another organization;
- unknown roles, missing membership, deleted membership, stale authorization version, and missing record scope are denied;
- nested documents inherit the same ownership boundary;
- audit creation and state mutation fail together or enter a visible reconciliation state;
- duplicate and concurrent mutation requests are idempotently rejected.

Tests must use synthetic organizations, stations, staff UIDs, incidents, vehicles, and dispatches. A passing policy unit test is not a substitute for Firebase Auth/Firestore emulator integration tests of the actual server implementation.

## 7. Decisions required before implementation

The product owner must confirm, in a later design review:

1. Whether one staff account may belong to multiple organizations.
2. Whether a responder may be assigned to multiple stations or only one active station at a time.
3. Whether organization admins can transfer incidents between stations, and what second-person approval is required.
4. Which incident fields are visible to viewers versus responders and dispatchers.
5. Whether emergency contacts/SOS are in scope at all, and the privacy/consent/retention model if they are.

Until these decisions and the trusted server implementation are complete, keep the deny-all rules and non-operational demo boundary unchanged.

## 8. SDK-independent Firebase backend authorization policy (implemented, not wired)

A pure policy module now exists at `functions/src/staffAuthorization.ts`, with synthetic regression tests in `src/test/firebaseBackendAuthorization.test.ts`.

The policy requires:
- a non-anonymous, email-verified Firebase identity;
- a non-disabled Auth user (the caller must obtain this from Admin SDK);
- a canonical, active membership whose UID matches the verified identity;
- a recognized role and operation-specific role allowlist;
- an explicit organization match;
- explicit station membership for non-admin roles; organization admins remain limited to their own organization.

**This is not a deployed or callable Firebase Function.** The repository currently has no Firebase Cloud Functions package, no `firebase-functions` / `firebase-admin` backend dependency set, and no approved server runtime configuration. The policy is intentionally SDK-independent so it can be tested without credentials or hosted access. A future trusted handler must verify the token with revocation checks, fetch the disabled state and canonical membership from Admin SDK, resolve the target record from Firestore, pass only server-resolved values to this policy, and return a minimal response. It must not accept client-supplied role, organization, station or actor fields as authoritative.

No Firebase Functions runtime, credentials, deployment target, hosted configuration, or operational endpoint was created or enabled in this task. Firestore browser rules remain deny-all.

### Server-owned audit event construction

Added `functions/src/serverAudit.ts` and synthetic tests in `src/test/firebaseServerAudit.test.ts`. The factory requires a successful authorization decision, derives actor UID/role and organization from that decision, validates entity/action/request ID/timestamp bounds, and returns a typed audit event. Caller-supplied actor or organization overrides are not part of its input contract.

This is a pure event-construction helper only. It does not persist records, provide immutable storage, or guarantee atomicity with an operational mutation. A future Admin SDK handler must write the audit event and associated Firestore state change in the same transaction where possible; audit failure must block the operation.

### Authorization-derived audit scope hardening

- Authorization decisions now retain the server-resolved station scope.
- The audit event factory derives station scope from that authorization decision; it no longer accepts a station ID as an independent input. This prevents an authorized actor/organization decision from being paired with a caller-selected station in the audit record.
- Added a regression assertion that a forged station value cannot override the authorized station.
- Tightened identity and membership validation to reject whitespace-only UIDs and malformed station membership entries.
- Audit detail must remain a short, non-sensitive operational summary; never include caller contact details, credentials, or unnecessary personal data.

### Firebase Admin token authentication adapter

Added `functions/src/authentication.ts` with an injected Admin Auth adapter. It parses a bounded Bearer header, requires `verifyIdToken(token, true)` (revocation checking), re-reads the Auth user, rejects deleted/mismatched/disabled users, rejects anonymous identities, and requires email verification in both the token and current Auth user record. It returns only the verified UID/provider context required by the authorization policy.

Eight synthetic tests cover valid authentication and each rejection path. The adapter is not connected to a deployed Admin SDK instance or exported HTTP/Callable endpoint. Canonical membership lookup remains a separate server-owned dependency; the membership path and multi-organization account policy remain unresolved product decisions, so no path convention has been hardcoded.

### Canonical membership document validation

Added `functions/src/staffMembership.ts` with a fail-closed parser for a membership document already retrieved by a trusted server, plus six synthetic tests. It checks expected UID equality, organization ID, recognized role, active/suspended/revoked status, and explicit station ID array; malformed or unknown values are rejected. It normalizes whitespace and deduplicates station IDs.

The parser deliberately does not query Firestore or decide which membership document is authoritative. The server must choose the lookup path from verified identity and the approved ownership model. Multi-organization membership and the canonical document path remain unresolved; until those decisions are approved, this parser is not wired to an operational request handler.

### Atomic mutation/audit transaction contract

Added `functions/src/atomicAudit.ts` and three synthetic tests. The helper requires an injected transaction runner and stages both the operational mutation and audit append through the same transaction object. Tests assert that a mutation is not committed when audit persistence fails, and an audit is not committed when the mutation fails.

This verifies the contract against a fake transaction runner only. It is not a Firebase Admin Firestore adapter and does not prove production transaction semantics until integrated and emulator-tested with the actual Admin SDK. No operation handler uses it yet.

### Canonical membership resolution

Added `functions/src/staffMembershipResolver.ts` and eight synthetic tests. The resolver accepts only a verified UID and a trusted repository adapter, validates the exact proposed path shape `organizations/{organizationId}/staff/{uid}`, checks that the path organization matches the parsed document, and returns a membership only when exactly one organization membership exists.

**Multi-organization safety:** because the product has not decided how one staff account selects or operates across multiple organizations, the resolver rejects zero matches, malformed paths, and multiple matches. It never chooses the first membership or accepts an organization selector from the caller. The repository adapter is still an injected interface; no Firebase Admin SDK query implementation or callable endpoint has been wired.

### Firebase Admin Firestore membership adapter and emulator integration

Added `functions/src/firebaseAdminMembershipRepository.ts`, which uses the Admin Firestore collection-group query `staff` filtered by the verified UID and returns document paths/data to the fail-closed resolver. It accepts a structural Admin Firestore interface so the pure policy layer remains SDK-independent; server construction must pass an Admin SDK Firestore instance, never a browser client.

Added adapter unit tests and `scripts/test-staff-membership-emulator.ts`. The emulator script uses Firebase Admin SDK against the local Firestore emulator to verify missing membership, a single valid membership, and rejection of multiple organization memberships. The Firestore emulator workflow now installs isolated `firebase-admin@12` and `tsx` test dependencies and runs this integration script after existing Firestore rules and role-change emulator tests. Workflow path filters include the backend source and integration script.

This is still a repository adapter, not a deployed endpoint. The Admin SDK is only instantiated by the emulator test; no production credentials or hosted project are accessed.

### Firebase Admin Auth + Firestore emulator integration

The emulator integration script now creates a synthetic email-verified Auth user through the Firebase Admin SDK, obtains an ID token from the local Auth Emulator, and passes it through the Admin Auth adapter and revocation-aware staff authentication boundary. It then disables the synthetic user and asserts that authentication rejects the token (the Admin SDK may surface disabled state during token verification or the subsequent user lookup). The same script exercises the Admin Firestore collection-group repository and membership resolver against synthetic Firestore documents, including the multiple-organization fail-closed case.

The CI workflow installs `firebase-admin@12` and `tsx` only in the runner's temporary test directory, starts local Auth and Firestore emulators, and executes the integration script. No hosted Firebase project or production credential is used.

### Authenticated staff-context composition

Added `functions/src/staffContext.ts` to compose the revocation-aware Firebase Admin Auth adapter with the Admin Firestore membership repository. It derives the membership lookup UID exclusively from the verified token identity. If authentication fails, no membership query occurs. The helper returns identity plus a fail-closed membership resolution; it does not authorize a resource operation. Callers must still resolve resource scope and invoke the backend authorization policy.

The Auth/Firestore emulator integration now exercises this composed path for missing, single-membership and ambiguous multi-organization cases. The synthetic Auth UID is also the UID on the Firestore membership document, so the test verifies the identity-to-membership binding rather than two unrelated synthetic identities.

### Dedicated backend typecheck

Added `tsconfig.functions.json` with strict TypeScript checking for all trusted backend modules, and added a separate CI matrix job `Trusted backend typecheck`. This prevents backend security modules from being silently excluded by the frontend-only `tsconfig.app.json` check.

## Firebase Functions runtime and read-only staff-context endpoint

Added an isolated `functions/` Node.js 22 package using pinned direct dependencies (`firebase-admin@13.0.2`, `firebase-functions@6.3.2`, `typescript@5.8.3`). The Firebase CLI configuration now points at this source directory and runs dependency installation plus the TypeScript build as a predeploy check. This is repository configuration only; no deployment occurred.

Added the callable `getMyStaffContext`. It:
- verifies the caller's Firebase ID token with revocation checking and re-reads the Auth user disabled state;
- derives the UID only from the verified token, then resolves the canonical staff membership through the Admin Firestore adapter;
- rejects missing, ambiguous, suspended or revoked membership;
- returns only the caller's UID, organization ID, role and station IDs;
- does not accept caller-supplied UID, organization, role or station selectors;
- exposes no incident, contact, dispatch, vehicle or alert data and has no mutation capability;
- maps failures to generic callable errors without exposing Firestore paths or provider internals.

Added a tested response projection that strips internal membership document paths and denies inactive or unresolved memberships. CI now has separate Functions runtime build and production-dependency audit jobs. The frontend-independent backend policy typecheck excludes the runtime entrypoint; the dedicated Functions build typechecks that entrypoint against the actual Firebase SDK packages.

The endpoint is not deployed or connected to the client. App Check enforcement, production origin/configuration review, dependency lockfile generation, emulator callable invocation, and operational resource authorization remain outstanding. Operational writes remain disabled.

### Callable emulator coverage

The Firestore/Auth emulator workflow now also builds and starts the Firebase Functions emulator. The integration script invokes `getMyStaffContext` over the callable HTTP protocol and verifies denial without membership, success for exactly one active membership, ignoring attacker-supplied UID/organization/role fields, denial for ambiguous membership, and denial for suspended membership. This tests the exported callable rather than only the underlying policy helpers. The Functions emulator uses only the local demo project ID and synthetic test identity.

### App Check enforcement

The deployed `getMyStaffContext` callable now requires Firebase App Check. The local Functions emulator explicitly disables App Check enforcement for deterministic synthetic integration tests. The browser client initializes App Check with a ReCaptcha v3 site key supplied through `VITE_FIREBASE_APP_CHECK_SITE_KEY`, only when an explicitly configured Firebase backend is enabled. No site key is committed. A deployed environment without a valid App Check client configuration will fail closed rather than silently accept unverified calls. App Check provider registration and environment-specific site-key configuration remain operator-controlled prerequisites; no hosted settings were changed.

### Frontend staff-context client

Added `src/integrations/firebase/staffContext.ts` as a narrow callable client. It requires explicit staging backend configuration and an authenticated Firebase user, invokes only `getMyStaffContext` through the Firebase Functions SDK (which supplies the user's current ID token), and verifies that the returned UID matches the signed-in user. The response parser in `staffContextContract.ts` validates role and station scope, caps station entries, rejects duplicates, and strips unrecognized fields. This wrapper is not yet wired into application navigation or role-sensitive UI; that must wait until the authentication screens and UX flow are reviewed.

## 8. Server-derived resource authorization foundation (implemented, not exposed)

The Functions package now contains a fail-closed resource-scope resolver:

- `functions/src/operationalResource.ts` accepts only the fixed resource collection allowlist (`incidents`, `dispatches`, `vehicles`, `alerts`, `stations`).
- It resolves a single document by ID through a repository interface and derives `organizationId` and `stationId` from the server-read document. Station documents use their canonical document ID as the station ID.
- Missing, legacy, malformed, mismatched, or unscoped records are denied. The resolver never infers ownership from city, display name, coordinates, proximity, or request-body values.
- `functions/src/firebaseAdminOperationalResourceRepository.ts` is the Admin Firestore exact-document adapter.
- `functions/src/operationalAuthorization.ts` composes canonical membership resolution, server-derived resource scope, and the role/station policy. It returns an authorization decision only; it does not return operational data or mutate anything.
- Synthetic tests cover valid same-station access, cross-organization denial, cross-station denial, legacy/unscoped denial, role allowlist denial, inactive membership, and ambiguous membership.

This is a reusable authorization foundation only. No incident, dispatch, vehicle, alert, or station read/write callable has been exported or connected to the browser. Legacy records without explicit ownership fields remain inaccessible. Before adding any data endpoint, the actual staging data schema must be migrated and independently checked against this ownership contract.

## 9. Atomic Admin SDK audit persistence (implemented; emulator verification pending)

- `functions/src/firebaseAdminAtomicAudit.ts` provides a concrete Firebase Admin Firestore transaction adapter.
- It executes the authorized mutation callback and creates the audit document in the same Firestore transaction.
- Audit document IDs are deterministic per actor and request UUID. The adapter uses `Transaction.create`, not overwrite semantics, so a duplicate request/audit ID aborts the transaction instead of replacing prior evidence.
- Audit timestamps are written with Firestore `FieldValue.serverTimestamp()`.
- The emulator integration script now checks successful joint commit and verifies that duplicate audit creation aborts the retried mutation.
- The adapter is not yet used by an operational callable. Authorization must be completed before invoking it; the mutation callback must complete all transaction reads before writes. No operational mutation endpoint has been enabled.

## 10. Read-only incident summary callable (implemented; exact-head verification pending)

- Exported `getAuthorizedIncidentSummary`, which authenticates a verified Firebase user, resolves canonical staff membership, and checks organization and station scope from the server-read incident document before returning data.
- The endpoint accepts only an incident ID; it does not accept caller-selected identity, role, organization, or station.
- Its DTO is allowlisted to incident ID, bounded title, city, recognized severity/status values, and a valid incident timestamp. It excludes exact coordinates, street address, caller/contact details, descriptions, impact counts, and raw ownership fields.
- The same server-read resource snapshot used for ownership validation is used for DTO projection, avoiding a second resource read and its associated time-of-check/time-of-use gap.
- Emulator coverage now exercises an authorized read, cross-station denial, unscoped-record denial, and exclusion of private fields.
- This is repository code only. It is not deployed or connected to the browser UI; App Check and staging prerequisites remain outstanding. Firestore browser rules remain deny-all.

## 11. Browser client contract for incident summaries (implemented; not UI-connected)

- Added `src/integrations/firebase/incidentSummary.ts` as the authenticated callable client for `getAuthorizedIncidentSummary`.
- The client requires configured Firebase and a signed-in user, sends only the incident ID, and validates the response through `incidentSummaryContract.ts` before returning it.
- The response parser enforces the ID match, bounded title/city, recognized severity/status enums, valid timestamps, and an explicit field allowlist. Unexpected server properties are not forwarded to UI code.
- Contract tests cover field stripping, malformed payloads, oversized text, enum violations, date validation, and ID mismatch.
- This service is intentionally not wired into dashboard navigation or any operational workflow until staging data ownership, App Check, and exact-head tests are verified.


## 12. Read-only station summary vertical slice

The trusted Functions package exports `getAuthorizedStationSummary`. It authenticates a verified, non-anonymous Firebase identity with revocation checking, resolves the canonical server-side membership, and authorizes the station document using its server-read organization scope and station document ID. The caller cannot select an organization, role, or station membership.

The response is a minimal allowlisted DTO containing only station ID, bounded name, and bounded city. It excludes coordinates, addresses, contact details, staffing data, ownership metadata, and raw document fields. Cross-organization, unassigned, missing, and malformed resources fail closed. The client wrapper and runtime response parser are present but are not connected to application UI.

Synthetic emulator coverage verifies an assigned station read, DTO field minimization, and cross-organization denial. This endpoint is repository code only: it is not deployed, App Check configuration remains an operator prerequisite, and browser Firestore rules remain deny-all.


## 13. Read-only vehicle summary vertical slice

The trusted Functions package exports `getAuthorizedVehicleSummary`. It performs verified, revocation-aware staff authentication, resolves canonical membership server-side, and authorizes the vehicle using the server-read organization and station ownership fields. The caller cannot select identity, organization, role or station.

The response is restricted to vehicle ID, a bounded display label, and a normalized status (`available`, `assigned`, `out_of_service`, or `unknown`). Live coordinates, crew, route, dispatch assignment, contact details, ownership metadata and raw fields are excluded. Unknown backend status values are represented as `unknown`, never inferred as an operational state.

Synthetic emulator coverage verifies assigned-station access, field minimization, and cross-station denial. The client wrapper and strict response parser are implemented but not connected to the UI. The callable is not deployed; App Check operator configuration remains outstanding; browser Firestore rules remain deny-all.


## 14. Read-only alert summary vertical slice

The trusted Functions package exports `getAuthorizedAlertSummary`. It requires verified, revocation-aware staff authentication, resolves canonical membership server-side, and authorizes the alert against organization and station ownership read from the alert document. Caller-supplied identity and scope are ignored.

The response contains only alert ID, bounded title and city, recognized severity, and normalized status. It excludes exact location, reporter identity and contact details, narrative description, response notes, ownership metadata and raw document fields. Unknown status values are represented as `unknown`; unknown severity is omitted. The client wrapper and strict response parser are implemented but are not connected to application UI.

Synthetic emulator coverage verifies assigned-station access, DTO minimization and cross-station denial. The endpoint is not deployed; App Check configuration remains an operator prerequisite and browser Firestore rules remain deny-all.

## 15. Identity preflight before operational lookups

The operational authorization composition now runs the SDK-independent identity policy before querying either canonical membership or an operational resource. Disabled accounts, anonymous identities and unverified email identities are rejected before those repository methods are called. A membership lookup failure also short-circuits the resource lookup.

Regression tests assert both the denial reason and that neither repository is touched for disabled, anonymous or unverified identities; a membership repository failure likewise produces no operational resource read. This is an additional least-privilege and data-minimization control, not a substitute for revocation-aware Firebase token verification in the callable boundary.

## 16. Callable identifier and audit-event validation

Read-only resource callables now share a strict parser for the one document ID
they accept. It rejects non-object payloads, inherited/missing fields, non-string
values, empty or padded strings, overlong values, path separators and control
characters. The server still resolves ownership from the exact Admin SDK
document read; this parser is not authorization.

Server audit-event construction separately restricts action names to a bounded
identifier format and rejects entity IDs containing path separators or
control characters. Audit document identity validates the actor UID length and
format before composing the actor/request-scoped document ID. These controls
reduce malformed-path and audit-record ambiguity; they do not grant any
operational write permission.

## 17. Canonical membership scope identifier validation

The runtime membership parser now validates the authenticated UID, organization
ID and each station ID as bounded Firestore document identifiers. It rejects
path separators, control characters and identifiers longer than 128 characters.
Organization and station IDs may still be whitespace-normalized as before;
the normalized values are the only values used in authorization decisions.
This is input-shape validation over a server-read membership document, not proof
that the membership document itself is trusted; provenance still comes from
the Admin SDK repository and exact canonical path checks.

The membership parser also requires `uid`, `organizationId`, `role`,
`status`, and `stationIds` to be own document fields. Prototype-inherited
values cannot satisfy canonical membership requirements.

Operational resource resolution applies the same bounded-ID policy to the
requested resource ID and the server-read organization/station scope values.
Path separators and ASCII control characters are rejected before the values
can participate in an authorization decision.

The SDK-independent authorization policy repeats identifier validation rather
than relying solely on the membership parser or callable boundary. This protects
future server handlers that call the policy directly: malformed authenticated
UIDs, membership UIDs, organization IDs, station assignments and resource
station IDs fail closed before an allow decision.

Resource summary callable payloads also reject unknown keys: each accepts
exactly its one resource ID and no caller-supplied UID, organization, role or
station selector. The emulator suite verifies that an otherwise valid incident
ID accompanied by forged identity/scope fields is rejected as invalid input.

## 18. Station and alert mapper data hygiene

The legacy station mapper now bounds station name, address and phone display
fields, and accepts engine/ambulance counts only as nonnegative safe integers.
The station-alert mapper requires explicit location verification plus valid
coordinates before exposing an alert location, rejects the null-island
coordinate, bounds IDs/display text, strips control characters from display text, accepts only known severity values, and
uses `unknown` rather than inventing a medium severity. Regression tests cover
malformed types, overlong values, invalid counts, and unverified coordinates.
These browser mappers remain subject to the active Firestore deny-all rules.
Station documents with malformed, path-like, control-character or overlong IDs
are excluded by the station mapper rather than becoming UI records with
ambiguous identities.

## 19. Centralized App Check enforcement policy

All callable endpoints now use one shared policy helper. App Check is enforced
by default; only the exact `FUNCTIONS_EMULATOR=true` marker disables it for
local/emulator integration tests. Missing, empty, false-like or unexpected
environment values remain fail-closed. Unit tests cover the default, emulator
exception and non-matching values. Production App Check registration and the
browser site key remain operator configuration prerequisites.
Nearest-station ranking also rejects invalid query coordinates and excludes
unverified or malformed station coordinates before distance sorting; invalid
distance inputs produce infinity rather than a misleading numeric result.
A regression test also invokes the legacy client station-alert creation function
and verifies that the non-operational write hard-stop rejects it before any
Firebase configuration or Firestore access is attempted.
Legacy realtime subscriptions now apply finite caps (200 verified station
records and 100 station alerts) so future authorized reads cannot accidentally
turn into unbounded collection streams. Current deny-all rules still prevent
browser access.

## 20. Read-only dispatch summary vertical slice

A fifth operational resource summary callable, `getAuthorizedDispatchSummary`,
now uses the same revocation-aware authentication, canonical membership,
server-read resource scope, role allowlist, App Check policy and strict
one-field request parser as the other summary endpoints. Its DTO contains only
the dispatch document ID, a recognized lifecycle status (or `unknown`) and an
optional normalized creation timestamp. Responder identity, vehicle, route,
coordinates, contact data, incident narrative and raw fields are excluded.
The emulator suite verifies the exact allowlist and denies cross-station access.
No dispatch creation, assignment, notification or responder operation is
implemented by this endpoint.

## 21. Authorized incident source provenance

The `getAuthorizedIncidentSources` callable first authenticates the staff
identity and authorizes access to the parent incident using server-derived
organization/station scope. Only then does its Admin SDK repository query the
two supported historical source-link field conventions, with a twenty-record
cap and document-ID deduplication. The response includes only bounded source
ID/name/type, safe absolute HTTP(S) URL and optional normalized publication
date. Notes, contact data and raw documents are excluded; unsafe URLs and
malformed records are omitted. Emulator tests verify the allowlist and
cross-station denial.

## 22. Vehicle telemetry mapper and write boundary

The vehicle mapper now rejects malformed vehicle/assignment/station document
IDs, bounds and strips control characters from callsigns, requires explicit
location verification, validates coordinates and speed, and marks stale or
future-dated telemetry as not fresh. Vehicle realtime subscriptions are capped
at 200 records. The legacy browser telemetry and lifecycle write methods are
covered by regression tests proving they stop at the non-operational write
guard before Firebase access.

## 23. Audit feed data integrity

The legacy audit feed mapper now validates and bounds audit document IDs, action
names, actor IDs, entity IDs and detail text; control characters are stripped
from display detail. Invalid entity types map to `unknown` rather than being
misrepresented as incidents, and structural integrity is marked false when
required provenance fields are invalid. The realtime audit feed remains capped
at 500 records, and browser-side audit writes continue to reject; trusted
server-side atomic audit persistence is the only implemented write path.

The legacy browser source mapper now mirrors the server-side provenance bounds:
valid document IDs, bounded source name/type/notes, control-character removal,
and HTTP(S)-only URLs capped at 2,048 characters. Its query remains blocked by
the active deny-all Firestore rules; the authorized callable is the future
server read path.

The incident mapper now applies explicit length bounds and control-character
stripping to titles, descriptions, location labels, city/postal fields, fire
type, affected-area and recommendation text. Malformed incident IDs are not
accepted as UI identities, and future-dated incident timestamps are treated as
unknown rather than displayed as current.

## 24. Shared callable authorization boundary

All resource-summary and incident-source callables now use one shared server
boundary for revocation-aware token verification, disabled/anonymous/unverified
identity rejection, canonical membership resolution, server-derived resource
scope and role authorization. Authentication failures map to a generic
unauthenticated response; all membership, resource and authorization failures
map to generic permission denial. Resource-specific DTO projection occurs only
after the shared boundary returns an authorized server-read snapshot. This
reduces policy drift between endpoints.
