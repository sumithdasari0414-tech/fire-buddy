# Supabase Edge Function security audit

**Status:** repository source audit in progress; provider resilience contracts have expanded; not a hosted configuration attestation.
**Reviewed source:** `supabase/functions/**` and `supabase/config.toml` on the FireBuddy authorization-hardening branch.
**Scope:** static review only. No Supabase project, secret store, hosted function, production data or provider was accessed.

## Inventory

| Endpoint | Primary behavior | Authentication path | Main controls observed |
|---|---|---|---|
| `compute-route` | Google Maps route proxy | Shared Firebase staff middleware | Role allowlist, per-UID quota, body-size limit, coordinate bounds, provider timeout |
| `route-matrix` | Multi-origin route matrix | Shared Firebase staff middleware | Role allowlist, per-UID quota, body-size limit, 15-origin cap, coordinate/key validation |
| `nearby-emergency-services` | Google Places lookup | Shared Firebase staff middleware | Role allowlist, per-UID quota, body-size limit, radius clamp, per-category result cap |
| `fetch-firms-fires` | NASA FIRMS fire-data proxy | Shared Firebase staff middleware | Dispatcher/admin allowlist, low per-UID quota, body-size limit, fixed geographic bounds, date/range validation |
| `translate-ui` | Google Translation proxy | Shared Firebase staff middleware | Role allowlist, per-UID quota, body-size limit, text-count/length and language validation |
| `firebase-roles` | Firebase staff role listing/provisioning/bootstrap | Separate Firebase token verification path | Revocation check, verified email, admin-claim gate, one-time bootstrap lock, idempotency record, audit intent/applied records, bounded body |

## Findings

### F-01 — Canonical membership was not checked by shared Edge middleware

**Severity:** High  
**Status:** Addressed in draft PR #45; exact-head CI and review pending.

Before PR #45, the shared middleware verified Firebase token revocation, email verification, role claim and quota, but did not re-read the canonical Firestore staff membership. The primary Firebase Functions boundary explicitly requires canonical active membership. A stale or orphaned custom role claim could therefore diverge from the authoritative membership record.

PR #45 adds a collection-group lookup requiring exactly one active membership, validates its identity/organization/station structure, applies the endpoint role allowlist to the canonical role and requires the token claim to match it. Missing, ambiguous, malformed or unavailable membership fails closed.

### F-02 — `firebase-roles` authority model is not aligned with canonical membership

**Severity:** High  
**Status:** Open; requires owner policy and implementation review.

The endpoint authorizes list/setRole using the Firebase token's `role === 'admin'` claim and changes custom claims. The primary backend uses a canonical Firestore `organizations/{org}/staff/{uid}` membership as the authorization source. The Edge role-management endpoint does not synchronize that canonical membership in the reviewed source.

Required decision: identify the sole role/membership authority, the authorized grant/revoke actor, organization scope, dual-control requirements, and reconciliation process. Do not use this endpoint for production role administration until aligned and independently reviewed.

### F-03 — `firebase-roles` is absent from the reviewed Supabase JWT configuration

**Severity:** High  
**Status:** Open; deployment behavior unverified.

The checked-in `supabase/config.toml` disables Supabase JWT verification for five Firebase-token-authenticated endpoints, but has no `[functions.firebase-roles]` stanza. The function itself verifies a Firebase ID token. If the deployed gateway retains its default JWT verification for this endpoint, a Firebase-only caller may be rejected before the handler runs; if the deployed setting differs, that must be evidenced from the actual project.

Do not change the setting until the intended gateway/authentication boundary is confirmed by the Supabase project owner and tested in isolated staging.

### F-04 — Supabase project identifier mismatch

**Severity:** High  
**Status:** Blocked pending owner confirmation.

The checked-in `supabase/config.toml` contains project ID `kamqkdgstmftravigdhn`. The prior execution register identifies `mfjletoyhxipmqltzpwx` as the intended project, but connector access to that project previously returned permission denied. These identifiers must not be assumed to refer to the same project.

Required: project owner confirms the canonical project ID and grants the connected account the minimum required access. No hosted change has been made.

### F-05 — Dedicated request-level tests for each provider handler are incomplete

**Severity:** Medium  
**Status:** Partially addressed; dedicated handler-level coverage remains open.

Shared provider resilience classification and Deno tests now cover quota (429), timeout, unavailable/server failure, malformed JSON, and stale/future/unknown timestamps. The routing, route-matrix, nearby-services and FIRMS adapters use this shared handling. This is helper/provider-contract coverage, not proof that every handler branch is exercised. Dedicated mocked Request/Response tests are still required for malformed body, authorization/quota denial, provider timeout/error and invalid response paths across all six endpoints, especially translate-ui and firebase-roles. No real provider calls should be used.

### F-06 — Role-management abuse controls require explicit review

**Severity:** High  
**Status:** Open.

The five shared-middleware endpoints use a per-UID Firestore quota. The separate `firebase-roles` handler has no equivalent per-account request quota in the reviewed source. Because it can list staff and change privileged custom claims, add an owner-approved, account-keyed quota and audit review after the role-authority model is resolved. Do not add IP collection or new telemetry without privacy approval.

## Positive controls observed

- Provider API keys are read from server-side environment secrets rather than returned to the browser.
- Provider requests have bounded timeouts.
- Route and Places endpoints validate coordinates and cap route/lookup work.
- FIRMS requests are restricted to a fixed geographic area and bounded day window.
- The shared middleware fails closed if Firebase identity, quota or request-body protection cannot be verified.
- Role changes claim a unique request ID before mutation and use intent/applied audit records.
- Bootstrap uses a one-time Firestore lock and retains failed state for operator reconciliation.

## Required next steps

1. Complete PR #45 review and exact-head CI.
2. Resolve F-02 with the accountable identity/authorization owner.
3. Confirm the canonical Supabase project ID and restore authorized access.
4. Confirm `firebase-roles` gateway JWT behavior in isolated staging.
5. Add handler-level tests for all six endpoints.
6. Obtain privacy/security approval for role-management quotas and audit retention.
7. Perform the live Supabase configuration review only after owner access and a staging environment are available.

**Release boundary:** this audit does not approve production deployment, live SOS intake, dispatch, responder notifications, provider integration or operational use.


## 2026-12-27 repository update

- PR #47 adds shared provider failure classification and Deno contract tests for rate limits, timeouts, provider unavailability, malformed payloads and stale/future observations.
- Four provider adapters now consume the shared provider resilience helper: compute-route, route-matrix, nearby-emergency-services and fetch-firms-fires.
- The static audit remains IN PROGRESS because direct handler-level negative tests for all six endpoints and the firebase-roles authority/configuration issues are not complete.
- The Supabase connector still lists no accessible projects; hosted configuration, secrets and JWT gateway behavior remain unverified.
