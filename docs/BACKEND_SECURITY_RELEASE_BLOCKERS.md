# FireBuddy backend security release blockers

**Status:** implementation in progress; this document is not a production approval.

## Immediate remediation committed

- The initial Supabase migration created three permissive policies on `public.sos_alerts`: anyone could insert, select, and update rows.
- The follow-up migration `20261202160000_lock_down_sos_alerts.sql` removes those policies, enables and forces RLS, revokes table privileges from the browser roles `anon` and `authenticated`, and removes the table from Supabase Realtime.
- The application SOS panel has a separate change that renders an unavailable state and does not subscribe to or query the SOS table.
- These repository changes do not prove that the migration has been applied to any hosted Supabase project. Verify the migration history and effective grants/policies in the actual project before any production use.

## Firestore rules: fail-closed containment

The Phase 1 branch's active `firestore.rules` and `firestore.rules.proposed` now deny all browser reads and writes across operational collections and unknown collections. This intentionally blocks client access until a station/record ownership model and trusted server-side operational API have been independently reviewed.

This is a safe containment posture, not a completed production authorization model. It means the browser cannot use Firestore for operational dashboards, contacts, audit reads, dispatch, vehicle telemetry, or incident updates. Trusted Admin SDK services bypass Firestore rules and must enforce caller authentication and authorization independently.

The emulator suite exercises synthetic anonymous, unroled, unverified, viewer, responder, dispatcher, and admin identities and verifies that all browser access is denied. The suite also checks incident creation, dispatch mutation, forged audit writes, and unknown collections.

Before any selective access is restored:
1. Define record ownership and station boundaries for every collection.
2. Specify server-owned role assignment and trusted backend operations.
3. Add explicit allow/deny tests for every role and collection, including cross-station isolation.
4. Keep audit creation server-only and test forged-client attempts.
5. Run emulator and isolated staging integration tests with synthetic data.
6. Have the Firebase project owner independently verify the project ID and deployed rules before any reviewed deployment.

The hosted Firebase project's deployed rules have not been independently verified in this work session. Do not deploy or weaken the deny-all rules merely to make the browser UI appear functional.

## SOS and dispatch safety

- SOS client access remains disabled. Do not re-enable the screen, realtime subscription, insert, or status mutation until a trusted server-side identity bridge is implemented and tested.
- Firebase staff identity and Supabase user identity are separate. A verified Firebase ID token must be verified server-side; a Supabase anonymous/public API key is not proof of staff identity.
- No UI toast, mock event, local simulation, or client response should be presented as a real emergency dispatch or notification.
- Real external dispatch, caller notification, CAD integration and live intake require separately authorized provider integration, server-side authentication, auditability, retries, idempotency, and an operational runbook.

## Other backend verification required

The current Edge Function source review found that `firebase-roles` verifies a Firebase ID token, but the provider-proxy functions below do not perform equivalent application-level caller identity/role checks in their handlers:

- `compute-route`
- `fetch-firms-fires`
- `nearby-emergency-services`
- `route-matrix`
- `translate-ui`

Supabase Edge Function gateway JWT verification alone is not staff authorization when the browser can call the function with the public Supabase anon key. These provider-backed endpoints therefore need a deliberate access model, server-side rate limiting/quotas, strict input bounds, abuse monitoring and provider-cost controls. Do not assume that keeping provider keys in server secrets is sufficient protection against cost exhaustion. The correct identity requirement must match the product workflow; do not blindly require dispatcher/admin access for harmless public-map features, and never accept a client-supplied role as proof.

- Review every Supabase Edge Function for caller authentication, authorization, input validation, rate limiting, provider-cost abuse, safe error responses and secret isolation.
- Verify Firebase custom-claim bootstrap is configured for the correct owner-controlled account and cannot be claimed by an unintended account.
- Run Firestore Emulator and Supabase local integration tests using synthetic data.
- Verify database migrations against a disposable test project before production migration.
- Confirm audit-log failures are visible and cannot be silently represented as successful administrative operations.

## Credential exposure

A tracked root `.env` file was removed from the current tree in a separate PR and environment-file patterns were added to `.gitignore`. This does not erase historical Git objects or revoke any credential. The repository owner must identify affected providers and rotate/revoke exposed credentials without copying their values into issues, chat, logs, or commits. Coordinate any Git-history rewrite with collaborators.

## CI evidence

The CI workflow runs the Bun-locked build, unit tests and ESLint independently. A green result is required for the exact final commit. A test pass does not replace Firebase/Supabase emulator tests, browser E2E, staging verification or production owner approval.

## Release gate

FireBuddy must remain a non-operational demo until all critical authorization, integration and operational checks have evidence. A public demo may be considered only with synthetic data, explicit simulation labels, no real caller intake, no live dispatch and no real emergency-service claims.

## Organization and station ownership design

The proposed organization/station ownership model is documented in `docs/FIRESTORE_AUTHORIZATION_AND_OWNERSHIP_MODEL.md`. It defines server-verified membership, organization and station scoping, role boundaries, mutation invariants, and the positive/negative integration matrix required before access can be restored. This is a design artifact only: it does not change active Firestore rules or create a trusted operational API.

The Firestore emulator containment suite has been expanded to test unauthenticated, anonymous, unroled, unverified, viewer, responder, dispatcher, and admin clients against reads, creates, updates, deletes, nested records, audit forgery, and unknown collections. Exact-head emulator execution remains required; a cancelled workflow is not a pass.

## Dispatch record integrity

The dispatch read model now carries explicit status and required-reference provenance. Unknown/missing status values cannot be mistaken for a pending approval, malformed ownership references are flagged, and invalid coordinates are excluded. The external submission seam requires positive provenance flags as well as an approved status. This remains client-side defensive validation only: it does not establish record ownership, validate incident/station existence, or replace the future trusted server authorization layer. No dispatch provider or operational write path has been enabled.

## Vehicle telemetry and audit integrity

Vehicle read models now distinguish explicit coordinate provenance, recognized lifecycle status, syntactically present station/incident references, and telemetry freshness. The five-minute freshness window is a provisional presentation threshold only. Audit mapping flags structural completeness without asserting actor authenticity or tamper resistance. These client-side checks do not establish station ownership, cross-record consistency, or immutable audit storage; those require trusted server-side enforcement and review. Browser writes remain blocked.

## Cross-record integrity gate

Pure validation helpers now enforce explicit incident/station, dispatch/incident/station, and optional vehicle assignment consistency, including same-organization scope. Missing references or organization IDs fail closed. Synthetic tests cover mismatched and absent links. The helpers are not yet connected to a trusted server-side operational handler; do not treat client invocation as authorization. Before operational use, implement server-owned reads and writes, verify caller membership/role and record scope on every request, and run the checks inside that trusted boundary. Browser rules remain deny-all.
