# FireBuddy backend security release blockers

**Status:** implementation in progress; this document is not a production approval.

## Immediate remediation committed

- The initial Supabase migration created three permissive policies on `public.sos_alerts`: anyone could insert, select, and update rows.
- The follow-up migration `20261202160000_lock_down_sos_alerts.sql` removes those policies, enables and forces RLS, revokes table privileges from the browser roles `anon` and `authenticated`, and removes the table from Supabase Realtime.
- The application SOS panel has a separate change that renders an unavailable state and does not subscribe to or query the SOS table.
- These repository changes do not prove that the migration has been applied to any hosted Supabase project. Verify the migration history and effective grants/policies in the actual project before any production use.

## Firestore rules: critical

The current `firestore.rules` file is not suitable for production. It allows public reads on operational collections including incidents, vehicles, alerts, emergency services, dispatches and audit logs. It also permits broad writes by any signed-in account on several collections.

`firestore.rules.proposed` is a stricter draft using Firebase custom claims. It is not a verified drop-in replacement. Before adopting it:
1. Run Firebase Emulator Suite rules tests for anonymous, ordinary authenticated, viewer, responder, dispatcher and admin identities.
2. Exercise every real client workflow against the proposed rules, including incident lifecycle transitions, vehicle GPS updates, alerts, dispatch approval, audit writes and emergency contacts.
3. Confirm all trusted backend writers use Admin SDK credentials held only in server-side secret storage.
4. Verify no client can assign or alter custom claims.
5. Confirm the production Firebase project and deployed rules version independently.

Do not publish either rules file merely because it exists in the repository.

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
