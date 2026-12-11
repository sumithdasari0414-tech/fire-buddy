# Phase 1 — Security remediation and development foundation

**Repository status: implementation substantially complete; final acceptance remains blocked by exact-head workflow results, integration tests, and owner-controlled infrastructure and repository settings.**
**Scope: non-operational demonstration only; synthetic data only.**

No hosted Firebase/Supabase settings, secrets, billing, production data, or deployments were changed.

## Implemented

### Firestore browser boundary
- Browser reads and writes are denied for incidents, sources, stations, vehicles, alerts, emergency-service cache, dispatches, audit logs, emergency contacts, SOS, and unknown collections.
- This is intentionally stricter than role-based access: record/station ownership has not been defined, so no browser role is allowed to read backend records.
- Firestore emulator tests exercise anonymous, unroled, unverified, viewer, responder, dispatcher, and admin identities; they verify denied reads, writes, audit forgery, SOS/contact access, and unknown collections.
- `firestore.rules.proposed` matches the active repository rules.

### Audit and role-change boundary
- Browser-side `writeAuditLog` rejects with an explicit server-only error.
- Firestore rules deny browser access to audit records.
- Firebase role management and first-admin bootstrap use the sequence: durable intent audit → custom-claims update → refresh-token revocation → completion audit.
- Deno tests cover successful ordering, failures at each stage (including completion-state persistence), reconciliation-marker failure, and preservation of the original error.
- This is not a distributed transaction across Firestore and Firebase Auth. If the workflow stops after intent or claims update, operator reconciliation is required before retrying.
- Role-change requests now require a UUID request ID and atomically claim a caller-scoped Firestore request record before changing claims. Replays are rejected; ambiguous failures are marked for operator reconciliation rather than automatically retried. A shared idempotency helper has unit tests for replay rejection, caller scoping, locked failure records, concurrent duplicate submissions, and reuse of a key with an altered payload. The browser-facing staff API now requires a stable request ID for each role-change operation and exposes a UUID generator; retries must reuse the same ID. This is at-most-once request admission, not a distributed exactly-once transaction.

### Supabase Edge authorization
- Existing shared middleware verifies Firebase ID tokens with revocation checks, rejects anonymous/unverified/unknown-role identities, enforces endpoint role allowlists, bounds request bodies and applies fail-closed per-user/per-function rate limits.
- Provider functions retain bounded input validation.
- Deno CI type-checks the shared middleware, role service and provider functions, and runs shared authorization/request-body/role-sequencing tests.
- A Firebase Auth + Firestore emulator integration suite now exercises actual Admin SDK operations with synthetic users: successful claims/audit/revocation, concurrent request admission, altered-payload replay rejection, claims-applied partial failure, and completion-state persistence failure. The emulator workflow starts both Auth and Firestore emulators; no hosted project or credentials are used.
- Hosted Firebase Admin credentials, Supabase secrets, deployed function configuration and real token behavior are not verified.

### Dependency and CI
- Dependency audit remediation pins the vulnerable transitive `websocket-driver` dependency to the patched line and regenerates the Bun lockfile.
- The gated remediation workflow completed its typecheck, unit tests, lint, build, production audit and full dependency audit successfully.
- CI and emulator/policy workflows are scoped to relevant source and rules changes.

## Latest verification

**Latest tested application/test code head:** `0aff347ec5dda7b965db59020fe965c28699eba8`. Documentation-only updates followed; a fresh exact-head run is required after the latest documentation and test updates.

- Full-history Gitleaks passed on code head `0aff347ec5dda7b965db59020fe965c28699eba8` (run `48820982452`).
- Core CI, browser smoke, Firestore/Auth emulator and dependency audit runs for that code head were cancelled after a later documentation commit updated the PR. No pass is claimed for those runs.
- The prior code head `d863dc06b158e73922377aba740040e37b8aa4b4` had passed core CI, dependency audit and full-history Gitleaks. Browser Chromium installation and Firestore/Auth emulator tests were still in progress; those are not acceptance passes.
- The earlier browser run on `96a84494343a774151918db448982f5cfffb8ff9` passed the app build and Chromium install but failed 6 of 22 desktop/mobile executions due to ambiguous selectors and an over-broad retry assertion. The selectors were subsequently narrowed.
- Earlier Firestore/Auth emulator runs were cancelled before a final test result. They are not counted as passes.
- No final green verdict is recorded. Exact-head browser and emulator checks remain mandatory.

## Phase 1 acceptance ledger

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Deny client operational writes | Implemented | Active repository rules deny all client writes |
| Prevent client-forged audit events | Implemented | Client writer rejects; rules deny all client audit access |
| Prevent broad cross-station reads | Safely contained | All client reads of backend collections denied pending ownership model |
| Server-side role-change audit sequence | Implemented | Intent → claims → token revocation → completion; not atomic |
| Duplicate role-change request admission | Implemented in code | Transactional caller-scoped UUID claim; repeated IDs are rejected |
| Idempotency helper unit tests | Added and wired into CI | Replay, caller scoping, locked failures, concurrent duplicate admission, altered-payload replay rejection |
| Role-change client request ID | Implemented | Client API requires caller-supplied stable UUID; retry must reuse it |
| Completion-state persistence failure | Guarded | Completion write is inside audited workflow; failure attempts `requires_review` marker |
| Partial role-change recovery | Guarded, manual reconciliation required | Failed requests remain locked as `requires_review`; no automatic retry or exactly-once claim |
| Shared Supabase staff authorization | Repository controls reviewed and tested | Hosted endpoint integration tests remain |
| Firebase Auth/Firestore role-change emulator integration | Added and wired to emulator workflow | Synthetic users, real emulator Admin SDK calls, audit records, idempotency and partial-failure recovery |
| Provider input validation and rate limiting | Existing controls reviewed and tested in CI | Hosted quotas/secrets/configuration unverified |
| Dependency advisory remediation | Implemented | Gated remediation workflow passed |
| Supabase environment identity | Owner verification required | Project ref `kamqkdgstmftravigdhn` is pinned in config; intended environment cannot be inferred |
| Hosted Firebase/Supabase configuration | Not verified | Requires owner-controlled access |
| GitHub branch protection / required reviews | Not configured | Must be enabled by repository administrator in GitHub settings |
| Full Git-history secret scan | Passed on prior head; latest-head rerun pending | Gitleaks scanned all reachable history on `1a8b38f2c0a8ec7a4661d0100c06a5622d339583`; current head has no returned scan result |
| Isolated Firebase Auth/Supabase endpoint integration | Not complete | Requires isolated test projects and credentials |
| Hosted rules/migration reconciliation | Not verified | No hosted resources were changed |
| Hosted backup, restore and monitoring | Not Phase 1 repository implementation | Separate infrastructure acceptance work |

## Remaining acceptance gates

1. Confirm successful exact-head workflow results after the partial-failure and client idempotency changes.
2. Run isolated endpoint integration tests with Firebase Auth and Firestore emulators or dedicated synthetic test projects; repository unit tests do not replace hosted integration verification.
3. Create an explicit station/record ownership model before selectively restoring any client reads.
4. Run isolated Firebase Auth/Supabase endpoint integration tests with synthetic identities and data.
5. Confirm the pinned Supabase project ref is the intended isolated development/staging project.
6. Have a repository administrator enable branch protection, required reviews and required status checks.
7. Complete a full Git-history secret scan and owner-led review/rotation of any affected credentials.
8. Reconcile repository rules with deployed Firebase rules through a separately reviewed owner-authorized process.

## Safety and deployment conditions

- Do not deploy these rules automatically or merge solely on the basis of repository CI.
- Do not enable live SOS, dispatch mutation, responder tracking, caller identity/location, emergency notifications, or real-person emergency data.
- Do not provision paid infrastructure or change billing without explicit owner approval.
- Any future server-side operational write service requires isolated staging, synthetic fixtures, independent security/privacy review and separate explicit authorization.



## Additional public-demo frontend safeguards

- Removed the NASA FIRMS ingestion status bar from the public dashboard. The public demo no longer starts periodic provider ingestion or exposes a manual sync control.
- Removed live route calculation requests from the map preview and station preview. The Google Maps view is now a base-map-only surface with no incident, station, fleet, or route feeds.
- The tactical map no longer reads or plots vehicle locations; it can display incident markers only when the shared explicit-verification guard accepts their coordinates.
- The command overview no longer subscribes to the vehicle feed. It labels fleet data as disconnected and counts only explicitly verified incident markers.
- Incident history and overview cards withhold street-level addresses unless the location has explicit verified provenance and valid geographic coordinates.
- Added a regression test for history address redaction and browser assertions that the public dashboard does not initiate FIRMS ingestion or route calculations.
- The browser workflow exposed three selector/assertion problems in the earlier test suite. Those were corrected with navigation-scoped selectors and a banner-specific test ID; exact-head rerun is pending.
- These are public-demo client/UI changes only. No Supabase source files, hosted services, credentials, or Firebase settings were changed.


## Incident-feed retry reliability

- Firestore snapshots marked `fromCache` are now labelled **stale** even when the browser is online; only a server-confirmed snapshot is labelled live. This avoids presenting cached data as current while the SDK is reconnecting.

- The shared Firestore incident listener now distinguishes permanent authorization/configuration failures from transient transport/service failures.
- Firestore `permission-denied`, `unauthenticated`, and invalid request/configuration codes do not trigger automatic retry loops. The UI receives only a generic feed error; a user-initiated reload remains available.
- Transient failures continue using bounded exponential backoff (1–30 seconds), reset after a healthy snapshot, and are cancelled when the final subscriber unmounts.
- Unit coverage verifies both no-retry behavior for permission denial and retry behavior for a transient `unavailable` response.
- Browser smoke selectors were corrected to target the sidebar navigation or main quick-action panel explicitly after the first completed Chromium run found duplicate accessible labels and an incorrectly nested navigation locator. The corrected browser suite must pass on the current head before acceptance.

## Additional public-demo privacy and safety boundaries

- Device GPS sharing has been replaced with a disabled placeholder. The demo does not request browser geolocation or transmit device coordinates to vehicle records.
- The toll-free/call-handling panel no longer fabricates incoming calls, caller identities, call states, or location traces.
- The emergency chatbot is disabled. Its previous canned responses were not qualified or validated emergency advice and included invented building-exit details.
- The safety guide now provides only general reminders and explicitly states that the demo has no verified building floor plan, local hazard context, or emergency-service connection.
- Regression tests cover the disabled GPS and call panels, disabled emergency chat, and the absence of invented site-specific exit guidance.

## CI runtime controls

- Firestore/Auth emulator job and its emulator command now have explicit runtime limits (20-minute job / 12-minute test step) so a stuck emulator cannot consume an unbounded runner.
- Core CI, browser smoke, full-history secret scan, and Firestore emulator checks run on the open Phase 1 pull request; duplicate Phase 1 branch-push triggers were removed to avoid running the same checks twice. The Supabase Edge workflow retains its existing trigger configuration.
- Supabase Edge policy job has a 15-minute job limit.
- These workflow-control changes are committed on the Phase 1 branch. Their own exact-head workflow runs must be confirmed before acceptance.


## Supabase Edge endpoint policy matrix

- Added `supabase/functions/_shared/edgeFunctionPolicy.ts` as the single source of truth for endpoint role allowlists and per-user rate limits.
- Updated all five Firebase-authenticated Edge endpoints to consume the central policy rather than duplicating role/quota literals in handlers.
- `fetch-firms-fires` remains restricted to dispatcher/admin and capped at four requests per minute. Route, route-matrix, nearby-emergency-services and translation endpoints retain their existing role set and respective quotas.
- Unknown endpoint names have no policy and fail closed in the policy lookup.
- Added Deno tests for policy completeness, bounded quotas, supported roles, the FIRMS restriction, and unknown-endpoint denial.
- The Edge policy workflow now type-checks the policy module and runs the new policy-matrix test.
- This is repository-level policy and test coverage; it does not verify hosted Supabase configuration, gateway deployment state, external provider credentials, or live provider behavior.


## Additional Firebase and public-demo hardening

- Firebase contact authentication now fails closed when Firebase is not explicitly configured; it does not start anonymous authentication against the local placeholder project.
- Contact subscriptions reject a blank owner UID and return without opening a Firestore listener when Firebase is unconfigured.
- Direct incident and incident-source collection reads now reject immediately when Firebase is not configured. Source reads also require a non-empty incident ID and bound both query variants to a finite limit.
- Added `src/test/firebaseReadFailClosed.test.ts` for the no-auth/no-contact-listener/no-incident-read behavior.
- The SOS trigger component is now a non-interactive disabled notice. Its previous local countdown and success toast no longer simulate emergency activation or imply responder notification.
- Removed automatic nearest-station assignment/alert creation from the dashboard render path.
- Dashboard status and metrics now identify sample/demo content; removed the false all-systems-operational, live SOS, 24/7 monitoring, and real GPS reporting claims.
- Firebase unconfigured state now says no connection is attempted and does not present a retry button that cannot work.
- Map preview labels now identify sample counts instead of live operational telemetry.
- Added browser assertions for the demo-only status, disabled SOS activation, non-live map labels, and unconfigured Firebase behavior.
- Firestore emulator CI now installs its test-only Node dependencies into an isolated temporary prefix, symlinks only that dependency directory into the workspace, and applies an eight-minute install timeout. This avoids resolving the entire application package tree for emulator-only tests. A concurrency group prevents duplicate push/PR emulator runs for the same branch from consuming runners simultaneously.
- These are repository changes only. No hosted Firebase settings, deployed rules, credentials, billing, or data were modified. Latest-head CI still needs to run before these changes can be accepted.


## Follow-up reliability and demo-output safeguards

- Incident-source reads now fail visibly when either supported Firestore query is denied or unavailable. They no longer convert permission failures into an empty array that the UI could describe as "no verification sources on record".
- Added regression coverage for denied source reads, genuinely empty source results, and blank incident identifiers.
- Removed synthesized alarm audio and spoken announcements from the simulated fire-detection panel. The demo remains visual-only and cannot emit a sound that could be mistaken for a real building alarm.
- Added a regression test asserting that synthetic detection never invokes browser speech synthesis or creates an AudioContext.
- These changes are committed after the last fully verified head. Exact-head CI, browser, emulator, dependency and secret-scan results must be confirmed before treating this follow-up as accepted.


## Station record validation hardening

- Station mapping now requires `verified: true` explicitly. Missing verification metadata is treated as unverified and the record is excluded.
- Station mapping requires an explicitly recognized status (`operational`, `busy`, or `offline`). Missing or unknown status is not silently promoted to operational.
- Latitude/longitude must be finite and within geographic bounds; missing coordinates and the placeholder (0, 0) are rejected.
- Station names must be present and non-blank.
- Added `src/test/stationValidation.test.ts` for explicit verification, status, coordinate bounds, placeholder coordinates and name validation.
- This validation is defense-in-depth in the client mapper. It does not authorize browser reads: active Firestore rules still deny all client access to the stations collection until an independently reviewed ownership model is implemented.


## Incident provenance and external-link hardening

- Incident coordinate mapping now requires an explicit `location verified: true` or `locationVerified: true` field in addition to a valid Firestore GeoPoint. Missing provenance, invalid coordinate ranges, non-finite values, and the placeholder (0, 0) are treated as unverified.
- Unverified incident records are mapped with NaN coordinates and a neutral `Location unverified` street label, preventing downstream UI components from accidentally displaying/routing to unverified location data.
- Incident source URLs are now accepted only when they are absolute HTTP or HTTPS URLs without embedded credentials. Script/data URLs, relative URLs, malformed values and credential-bearing URLs are discarded before rendering.
- Added regression tests in `src/test/incidentLocationProvenance.test.ts` and expanded `src/test/incidentSourcesFailure.test.ts`.
- This is client-side data validation and presentation defense-in-depth. Firestore browser access remains denied by the active repository rules; it does not replace server-side authorization or independent provenance review.


## Incident severity provenance hardening

- Firestore incident severity is now marked verified only when the source contains one of the recognized values: `low`, `medium`, `high`, or `critical`.
- Missing or unrecognized severity retains the legacy `medium` enum value only as an internal compatibility fallback and carries `severityVerified: false`; dashboard detail/history views label it as unverified and the priority list excludes it from high/critical severity selection.
- The sample report export labels these records `SEVERITY UNVERIFIED` instead of presenting the compatibility fallback as a source-confirmed assessment.
- Regression tests cover recognized and unrecognized severity values in both the incident mapper and Firestore read-model contract.
- This is data-provenance handling, not an automated severity assessment. No dispatch or responder workflow is enabled.


## Incident impact-count provenance hardening

- Firestore injury and death counts are now accepted only as non-negative safe integers. Missing, malformed, negative, or partial values do not become zero.
- `Incident.humansDetected` is nullable. It is populated only when both injury and death counts are present and valid; otherwise the UI data model carries `null` (unknown).
- The generated fallback recommendation text now says `not reported` for missing impact counts and damage estimates instead of implying zero injuries/deaths or zero damage.
- Estimated damage accepts finite non-negative numeric values, including fractional values; it is validated separately from integer person counts.
- Regression tests cover absent, partial, and complete synthetic impact records.
- This mapper behavior is not an injury-counting capability and must not be used for emergency decision-making.


## Incident lifecycle status provenance hardening

- Incident lifecycle status is now marked verified only when the source supplies a recognized lifecycle value or a documented legacy alias.
- Missing and unknown source statuses retain the legacy `unverified` enum fallback for compatibility, but carry `statusVerified: false`.
- Incident detail/history views label these values as unverified; sample report exports do not present the fallback as a confirmed state.
- The read-only lifecycle timeline does not highlight any current step when the source status is unverified. It explicitly states that no current step is asserted.
- Regression tests cover recognized values, legacy aliases, missing/unknown values, and lifecycle timeline behavior.
- Lifecycle writes remain disabled in the non-operational demo. This change does not authorize incident transitions or enable dispatch.

- A legacy `contained` value is not mapped to `resolved`; because containment is not equivalent to a confirmed closure, it remains an unverified source status until an explicit lifecycle mapping is approved.
- The lifecycle timeline requires a positive `statusVerified` flag before it highlights any current step; absent provenance is treated as unknown.

### Organization/station ownership architecture and emulator coverage
- Added `docs/FIRESTORE_AUTHORIZATION_AND_OWNERSHIP_MODEL.md` defining organization and station scope, canonical server-managed memberships, role boundaries, operation-specific invariants, and the positive/negative tests required before any access is restored.
- The document is explicitly a proposal, not an implementation or deployment. Firestore browser rules remain deny-all; no Supabase source or hosted service was changed.
- Expanded the Firestore emulator matrix to include unauthenticated clients and verify denied reads, creates, updates, deletes, nested operational access, audit forgery, and unknown collection access for each authenticated role class. This is containment testing only; it does not prove a future server API's authorization.

### Dispatch state and reference provenance hardening
- Dispatch read mapping now marks status verified only when the source contains one of the recognized dispatch states. Missing or unknown values retain a compatibility fallback but are explicitly unverified.
- Required incident and station references are separately marked verified only when both are non-empty strings. This is syntactic integrity only; it does not prove the referenced records belong to the same organization or station.
- Dispatch location mapping rejects malformed, out-of-range, and placeholder coordinates.
- The external dispatch submission seam now requires an explicitly verified approved status and verified required references before it can consider provider submission. No provider is configured, and the demo write boundary remains closed.
- Regression tests cover missing/unknown status, incomplete references, invalid coordinates, and submission attempts with unverified provenance.

### Vehicle telemetry and audit read-model integrity
- Vehicle mapping now requires explicit location provenance in addition to valid coordinates; a GeoPoint alone is not treated as proof. Invalid and placeholder coordinates are excluded.
- Vehicle lifecycle status is separately marked verified only for recognized lifecycle values. Station and incident references are flagged only when non-empty identifiers are present; this is syntactic completeness, not proof of same-organization ownership.
- Vehicle telemetry is marked fresh only when its timestamp is present, not in the future, and no older than five minutes. This is a provisional UI/read-model freshness indicator, not a dispatch SLA or trusted server control.
- Audit read mapping validates required structural fields and recognized entity types. `integrityVerified` means structural completeness only; it does not authenticate the actor, prove event origin, or establish immutability. Browser audit writes remain rejected and Firestore client access remains deny-all.
- Added synthetic tests for vehicle provenance, stale/future telemetry, malformed references and speed, plus audit mapping integrity.

### Cross-record incident, station, dispatch and vehicle integrity
- Added pure validators for incident-to-station links and dispatch-to-incident/station links. They require explicit identifiers and organization scope; missing scope is rejected rather than inferred.
- Optional vehicle validation requires the vehicle's organization, station and incident assignment to match the dispatch context.
- Synthetic regression tests cover valid links, missing identifiers/scope, cross-station references, cross-organization references and mismatched vehicle assignments.
- Important boundary: these validators are not yet wired into a trusted server handler because the repository does not currently provide an operational server-side dispatch authorization path. They are reusable validation primitives, not an access-control boundary. Browser Firestore access remains deny-all; no operational writes or external dispatch are enabled.
- Corrected dispatch status whitespace normalization so canonicalization handles actual whitespace and hyphens.

### Cross-record validation implementation

- Added `src/integrations/firebase/recordIntegrity.ts` with pure, fail-closed validators for incident/station and dispatch/incident/station/optional-vehicle references. When a dispatch names a vehicle, the corresponding vehicle record must be resolved and its ID, organization, station, and incident assignment must match; a vehicle object cannot be attached to a dispatch that does not name it.
- Added `src/test/recordIntegrity.test.ts` with synthetic tests for missing scope, organization mismatch, station mismatch, incident mismatch, missing vehicle resolution and unexpected vehicle objects.
- These validators compare only the records passed to them. They do not fetch records, authenticate callers, prove Firestore existence, enforce authorization, or make any operation safe to execute. They must be invoked inside a future trusted server boundary after server-side record resolution.

### Client-side operational write-boundary audit

- Audited Firebase integration write entry points for contacts, incident lifecycle, dispatch, station alerts, nearby-facility cache, vehicle telemetry/status, audit events, and NASA FIRMS ingestion.
- Found the FIRMS persistence helper was the remaining direct Firestore incident-write path without the shared non-operational guard. Added the guard to both `storeDetections` and `ingestFirmsDetections`, so ingestion now stops before provider invocation or Firestore persistence.
- Extended `src/test/nonOperationalWriteBoundary.test.ts` to assert that both FIRMS mutation entry points reject in the demo.
- This audit covers browser-side helpers in the reviewed Firebase integration directory. It does not establish that all server-side provider endpoints are authorized; no Supabase source or hosted configuration was changed.
