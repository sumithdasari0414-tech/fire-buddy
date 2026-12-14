# FireBuddy Firebase Functions

This package contains trusted server-side Firebase Functions. It is intentionally
isolated from the browser application and uses Firebase Admin SDK credentials
provided by the managed Functions runtime. Do not add service-account keys or
other credentials to this directory.

## Runtime

- Node.js 22
- TypeScript strict mode
- Firebase Admin SDK 13.0.2
- Firebase Functions SDK 6.3.2

Build locally with:

```sh
npm ci --prefix functions
npm --prefix functions run build
```

CI installs this package with the committed `package-lock.json` using `npm ci`,
builds the Functions runtime, and audits production dependencies. Update the
lockfile whenever `package.json` changes; do not hand-edit resolved versions or
integrity hashes.

## Exported callable

### `getMyStaffContext`

Read-only self-service callable. It verifies the Firebase ID token with
revocation checking, re-reads the Auth user, resolves exactly one canonical
membership under `organizations/{organizationId}/staff/{uid}`, and returns
only the caller's UID, organization ID, role and station IDs.

The endpoint does not accept caller-selected identity or scope, and does not
read or mutate incidents, dispatches, vehicles, alerts, contacts or other
operational records. It is not a dispatch endpoint.

App Check is required outside the Functions emulator. Configure a ReCaptcha v3
site key through the public build-time variable
`VITE_FIREBASE_APP_CHECK_SITE_KEY` after registering the app with Firebase App
Check. The site key is public configuration, not a secret. If production
App Check is not configured correctly, calls fail closed.

## Emulator integration

The repository's Firestore/Auth/Functions emulator workflow builds this package
and exercises the callable using synthetic Auth users and Firestore membership
documents. Never use real emergency incidents, responder identities, or live
contact data in emulator tests.

## Deployment status

This package and callable are repository code only. They have not been
deployed. Do not deploy until exact-head CI, App Check registration/configuration,
staging security review, and operational approval are complete. Firestore browser rules remain deny-all.


## `getAuthorizedIncidentSummary`

A read-only callable for a single incident summary. It requires a verified staff identity and an active canonical membership, then authorizes against organization and station ownership read from the incident document. The response is a small allowlisted DTO and excludes exact location, contact data, narrative description, impact counts, and raw document fields. Cross-scope, missing, malformed, and legacy unscoped records are denied. The callable is not deployed and is not connected to the browser UI.


## `getAuthorizedStationSummary`

Read-only station directory callable. It requires verified staff authentication, resolves canonical membership server-side, and authorizes against the station document's organization and document ID. The response includes only station ID, bounded name and city. Coordinates, addresses, contact details, staffing information and raw fields are excluded. Synthetic emulator coverage exercises the allowed and cross-organization-denied cases. The endpoint is not deployed or wired into the UI.


## `getAuthorizedVehicleSummary`

Read-only vehicle directory callable. It requires verified staff authentication, resolves canonical membership server-side, and authorizes the vehicle against server-read organization and station scope. The response contains only vehicle ID, bounded display label and normalized status. It excludes live location, crew, route, dispatch assignment, contacts and raw document fields. Unknown statuses are represented as `unknown`. Synthetic emulator coverage exercises allowed access, privacy minimization and cross-station denial. The endpoint is not deployed or wired into the UI.


## `getAuthorizedAlertSummary`

Read-only alert summary callable. It requires verified staff authentication, resolves canonical membership server-side, and authorizes the alert using server-read organization and station scope. Its response is limited to alert ID, bounded title/city, recognized severity and normalized status. Reporter/contact details, exact location, narrative description, response notes and raw fields are excluded. Synthetic emulator coverage exercises allowed access, field minimization and cross-station denial. The callable is not deployed or connected to the UI.

## Callable input validation

The incident, station, vehicle and alert summary callables accept one resource
identifier each. They use the shared `parseCallableResourceId` boundary:
- payload must be a non-array object with exactly the one expected resource-ID field;
- the selected field must be an own property containing a string;
- the identifier must be non-empty, at most 160 characters and have no
  surrounding whitespace;
- path separators and Unicode C0, DEL and C1 control characters are rejected;
- values are never coerced from numbers, objects or other types.

This validates the identifier shape only. Authorization still resolves the
resource by exact document ID and derives organization/station ownership from
the server-read document. Synthetic unit tests cover valid IDs, missing and
malformed payloads, path separators, control characters and boundary lengths.

The browser callable wrappers apply the same document-ID shape checks locally
before making a request. This is only an input-quality optimization: server
validation and server-derived authorization remain mandatory and authoritative.

For browser staging variables and App Check setup prerequisites, see
`docs/FIREBASE_STAGING_CONFIGURATION.md`. This is configuration guidance
only; it does not authorize a staging deployment.

### Dispatch summary callable

`getAuthorizedDispatchSummary` is a read-only, station/organization-scoped
callable. It returns only the dispatch ID, recognized lifecycle status and
optional creation timestamp. It does not expose responder, vehicle, route,
location, contact or incident narrative data, and it does not perform dispatch
operations.

### Incident source provenance callable

`getAuthorizedIncidentSources` requires authorization to the parent incident
before reading linked source records. It returns at most twenty deduplicated
entries and excludes notes, contact details and raw source documents. Only
absolute HTTP(S) URLs without embedded credentials are returned.


## Server-side incident intake foundation (not callable)

`IncidentIntakeService` composes the existing citizen-draft validator and
canonical incident record with the existing Admin Firestore transaction
boundary. It creates, in one transaction:

- `incidents/{incidentId}`: one canonical unverified incident;
- `incidentIntakeRequests/{requestId}`: a payload/identity fingerprint for
  safe retry replay; and
- `auditLogs/{eventId}`: the initial creation audit event.

A repeated request ID with the same source, normalized draft and actor identity
returns the original incident ID without creating another record. Reusing that
request ID with different content or identity returns a conflict. An
inconsistent idempotency receipt fails closed. The incident remains unverified,
unrouted, without an organization/station assignment, and with AI/severity/
priority fields pending or unknown.

The service performs no geocoding, AI inference, notification, dispatch,
responder contact or external provider call. The module is not imported by
`index.ts`, is not exported as a callable, and is not wired to the browser SOS
button. It is a server-side implementation slice for emulator/test validation
only. Do not expose it until an isolated staging project, App Check, privacy
review, owner approval and a separately reviewed citizen intake endpoint exist.

Synthetic unit tests cover atomic writes, idempotent retries, conflicting
request reuse, invalid input, transaction rollback and unknown AI/location
states. These unit tests do not replace Firestore emulator or hosted E2E tests.
