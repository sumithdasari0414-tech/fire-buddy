# FireBuddy Phase 1 — implementation status and integration contract

**Branch:** `chatgpt/phase1-core-foundation`  
**Parent:** PR #25 reliability/reconciliation assurance  
**Status:** foundation and gap audit; not a deployable emergency-response system.

## Existing application preserved

The existing React/Vite dashboard and its panels remain in place. The current dashboard is a command-centre-style demonstration, not a citizen emergency app connected to live services.

Evidence reviewed at the parent commit:
- `src/pages/Index.tsx` routes between existing overview, incident, map, vehicle, notification, SOS, dispatcher, staff and facility-style panels.
- `src/data/mockData.ts` contains city and incident demonstration data. This remains a demonstration source, not a permanent backend.
- `src/integrations/firebase/client.ts` initializes Firebase from environment configuration and exposes `isFirebaseConfigured`; incomplete configuration falls back to the local demo project.
- `src/integrations/firebase/staffContext.ts` obtains canonical staff context through a callable function; it does not accept a client-selected UID, role, organization or station.
- `functions/src/index.ts` exposes authenticated, scoped, read-only staff/resource callables and default-off duplicate-review callables.
- `firestore.rules` denies browser reads and writes for operational collections and defaults to deny-all.
- `src/components/dashboard/SosAlertsPanel.tsx` explicitly reports the SOS feed unavailable.
- `src/components/dashboard/DispatcherConsole.tsx` explicitly disables dispatch actions.
- `src/components/dashboard/IncidentMap.tsx` labels its fallback as a preview and uses sample incident data; it is not a live operational map.

## Phase 1 module status

| Module | Current evidence | Status |
|---|---|---|
| Existing command-centre UI | Existing React dashboard and panels | Demo UI exists |
| Firebase project configuration | Environment-driven Firebase config; no credentials supplied in this branch | Structure exists; hosted connection unverified |
| Firestore | Firebase client + fail-closed rules + indexes for duplicate review | Server-side foundations exist; citizen data model and live collection access not enabled |
| Authentication | Firebase Auth SDK used by staff context client and server token verification | Staff identity path exists; citizen login/registration UI and end-to-end account lifecycle not implemented |
| Roles and authorization | Canonical staff membership resolution and server-derived scope | Staff authorization foundation exists; full citizen/staff role matrix and route guards incomplete |
| Storage | No prior Storage rules file found | Added fail-closed Storage rules; uploads intentionally unavailable |
| Cloud Functions | Authenticated read-only functions and default-off duplicate review | Partial backend; no citizen SOS create callable or dispatch mutation endpoint |
| FCM | No verified messaging registration/send workflow | Not connected |
| SOS reporting | SOS panel states feed unavailable | Not implemented as a live workflow |
| Incident verification | Duplicate candidate human-review path exists; incident mutation callables remain unexported | Partial review foundation; full incident lifecycle unavailable |
| Dispatch | Dispatcher UI is deliberately unavailable; mutation coordinator not exported | Not implemented operationally |
| Map | Preview with sample data; Google Maps configuration is optional | Provider/map UI may render; no authorized live incident/station/vehicle feed |
| Facilities | Sample station data exists | Not a verified facility directory or admin CRUD workflow |
| Audit | Server-side audit transaction foundations and structured logging | Partial; not full operational event lifecycle |
| Tests | Unit, emulator and browser CI workflows | Repository tests only; no live end-to-end Firebase workflow evidence |

## Firebase configuration change

Added `storage.rules` and registered it in `firebase.json`. All Storage reads and writes are denied until the application has:
1. An authenticated upload workflow.
2. Server-verified incident ownership and role/scope checks.
3. File size/type/content validation and malware-handling policy.
4. A metadata record tied to the authoritative incident.
5. Emulator tests for allowed and denied access.

This is a security baseline, not a claim that Firebase Storage is connected or deployed.

## Required Firebase data model (target only; not created in a hosted project)

Use server-owned documents and stable IDs. Do not let clients choose role, organization, station, verification or dispatch state.

- `users/{uid}`: minimal profile; role and active status set by trusted administration.
- `staffMemberships/{membershipId}`: canonical staff role, organization and station scope.
- `incidents/{incidentId}`: reporter reference, category, location/provenance, submittedAt, verificationStatus, lifecycleStatus, version.
- `incidentEvents/{eventId}`: append-only state transitions with actor, timestamp, reason and resulting version.
- `incidentSources/{sourceId}`: source provenance and bounded evidence metadata.
- `emergencyContacts/{contactId}`: user-owned contacts with explicit privacy rules.
- `facilities/{facilityId}`: verified facility directory records and verification timestamp.
- `vehicles/{vehicleId}`: server/provider-owned status; no fabricated live coordinates.
- `dispatches/{dispatchId}`: trusted server-owned approval and assignment state; disabled until separately approved.
- `notifications/{notificationId}`: user-targeted notification metadata.
- `auditLogs/{auditId}`: append-only server-written audit events.
- `systemSettings/{settingId}`: administrator-only server-managed settings.
- `duplicateCandidates/{candidateId}` and `duplicateReviews/{reviewId}`: existing duplicate-review workflow records.

The names above are a target schema, not a statement that these collections were created in Firebase.

## Required environment configuration

Browser Firebase configuration (public project identifiers, not private credentials):
- `VITE_FIREBUDDY_BACKEND_ENV=staging`
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_STORAGE_BUCKET` (when Storage is enabled)
- `VITE_FIREBASE_MESSAGING_SENDER_ID` (when FCM is enabled)
- `VITE_FIREBASE_APP_CHECK_SITE_KEY` (when App Check is enabled)

Other integrations:
- Google Maps browser key with HTTP referrer restrictions, if Google Maps is selected.
- FCM web push VAPID public key, service-worker setup, and server-side send policy, if web push is approved.
- Server-only provider credentials must be stored in managed secret storage, never in Vite environment variables, source files, chat, or client bundles.

Do not commit a `.env` file or service-account JSON. No API key, credential or token was added by this change.

## Safe implementation order

1. Confirm a dedicated non-production Firebase staging project and owner authorization.
2. Configure Auth providers, App Check, Firestore, Storage and Functions in staging; capture exact deployed rule/index revisions.
3. Implement citizen account lifecycle with role fixed to citizen at registration; all privileged roles provisioned only by trusted administrators.
4. Add protected routes and server-derived authorization; UI visibility is not an authorization boundary.
5. Add a citizen incident-submission callable with schema validation, rate limiting, idempotency, privacy minimization and explicit `submitted/unverified` status. No dispatch side effect.
6. Add evidence upload only after Storage ownership rules and validation are tested.
7. Add operator review actions as audited transactions; rejection/verification must not imply dispatch.
8. Add map queries only for records the authenticated operator is authorized to see. Mark source and freshness; never fabricate vehicle locations.
9. Add facility administration with provenance and verification dates.
10. Add FCM only for approved, non-emergency test notifications until independent review and written operational authorization.

## Non-operational boundary

This repository change does not enable real SOS, emergency calls, dispatch, responder tracking, evacuation, or emergency notifications. FireBuddy must not be used to request help in a real emergency; use the local emergency number. A demonstration countdown or submitted demo report must never be represented as an actual emergency service connection.

No hosted Firebase project was accessed or changed. No collection was created in a hosted project. No rules were deployed. No storage upload, FCM, Google Maps live data, citizen registration, live SOS, or end-to-end operator workflow was tested.
