# Phase A — Backend security implementation

**Working branch:** `chatgpt/phases-a-e-consolidation`  
**Status:** implementation committed; exact-head automated verification and hosted staging deployment remain outstanding.

## Firebase identity boundary

The browser's Supabase publishable key is not treated as staff identity. The application now obtains a Firebase ID token from the signed-in Firebase staff account and sends it as the Authorization bearer token when invoking these Edge Functions:

- `compute-route`
- `route-matrix`
- `nearby-emergency-services`
- `fetch-firms-fires`
- `translate-ui`

These five endpoints import `supabase/functions/_shared/firebaseAuth.ts`. The shared middleware:

1. accepts POST requests only;
2. rejects oversized declared request bodies;
3. requires a bearer Firebase ID token;
4. verifies the token with Firebase Admin, including revocation checking;
5. rejects anonymous and unverified-email accounts;
6. requires one of the explicit staff custom-claim roles;
7. applies a Firestore-transaction-backed per-user/per-function minute quota; and
8. fails closed if identity verification or the quota store is unavailable.

Current per-user limits are 30/minute for route calculation, 12/minute for route matrix and nearby services, 4/minute for FIRMS fetch, and 10/minute for translation. The rate-limit collection uses a stable per-user/function document, so storage does not grow once per request.

## Supabase gateway configuration

`supabase/config.toml` disables Supabase JWT verification only for the five endpoints above, because the bearer token they receive is a Firebase token. This is safe only while the shared Firebase Admin middleware remains in place and is deployed with those functions. Do not remove the middleware or expose these functions publicly.

The `firebase-roles` function retains the default Supabase gateway JWT check and separately verifies the Firebase ID token in its validated request body.

## Role administration hardening

The Firebase role function now:

- verifies revoked/expired Firebase tokens and verified email;
- serializes first-admin bootstrap through a Firestore singleton lock;
- retains a failed bootstrap lock for explicit operator review;
- scans all Firebase Auth pages when checking for an existing admin and listing users;
- rejects role assignment to disabled or unverified target accounts;
- requires a vehicle ID for responder assignments;
- preserves unrelated custom claims while deliberately clearing stale responder vehicle claims; and
- treats audit-write failure as an unconfirmed role update instead of returning success.

A role mutation may have applied before a later audit write fails. The endpoint returns an error requiring account-claim and audit-log reconciliation; do not blindly retry without checking the target account.

## Client-side integration

The application uses `src/integrations/supabase/invokeStaffFunction.ts` to obtain and send the Firebase ID token. Route, route-matrix, nearby-service, FIRMS and translation calls use this wrapper. FIRMS polling and machine translation wait for a verified staff account with an assigned role; unauthenticated visitors use the English/curated translation fallback and do not trigger provider calls.

## Outstanding verification and deployment

This is not a production security certification. Before closing Phase A:

- [ ] Run TypeScript build, unit tests and ESLint on the exact latest consolidated commit.
- [ ] Add/execute Deno Edge Function tests for missing, malformed, expired, revoked, anonymous, unverified, wrong-role and valid Firebase tokens.
- [ ] Exercise quota boundaries and Firestore rate-limit-store outage behaviour.
- [ ] Add provider contract tests for timeouts, malformed responses, quota exhaustion and partial upstream failures.
- [ ] Deploy the matching `supabase/config.toml` and Edge Functions to a dedicated staging project.
- [ ] Confirm the Firebase service-account secret is present in the Supabase secret store and scoped to the intended Firebase project.
- [ ] Verify the functions reject the Supabase anon token and accept only valid Firebase staff tokens.
- [ ] Confirm rate-limit collection access is server-only and review retention/monitoring.
- [ ] Run full role-based application workflows against staging.

No production project, secrets, billing settings or emergency-service provider was changed by these commits. SOS, caller tracking, real dispatch and real emergency notifications remain disabled.
