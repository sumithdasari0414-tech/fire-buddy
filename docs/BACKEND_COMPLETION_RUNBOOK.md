# Backend completion runbook

This project uses Firebase Auth and Firestore for staff identity and operational data, with Supabase Edge Functions and Postgres for provider calls and SOS records. The code in this branch is not deployed by this document.

## 1. Validate the branch

From the repository root:

```sh
npm ci
npm test
npm run test:rules
npm run lint
npm run build
deno test --node-modules-dir=auto supabase/functions/_shared/bounded-json_test.ts
for entrypoint in supabase/functions/*/index.ts; do
  deno check --node-modules-dir=auto "$entrypoint"
done
```

Deploy only after all commands pass and the changed SOS flow has been exercised in a non-production Supabase project.

## 2. Staging project and Firebase identity

The connected account did not expose the previous Supabase project `kamqkdgstmftravigdhn`. A separate staging project, `lrthwxunkfudxbdnoahh`, was created in the connected organization in ap-south-1 at a quoted cost of $0/month. It is configured in `supabase/config.toml`. The frontend publishable URL and key are in `.env.example`; never put a service-role key there.

The Firebase project ID used by the client and token verifier is `fire-buddy-f33c5`. The local Firebase CLI currently has no authorized account. Confirm Firebase Auth providers, anonymous sign-in, email verification, and authorized domains in that project before accepting staging traffic.

Current account checks found the existing Firebase project and Supabase staging project. Supabase staging is `fire-buddy-staging` (`lrthwxunkfudxbdnoahh`), ACTIVE_HEALTHY, in `ap-south-1`. It has the secured SOS schema and the `sos-alerts` function deployed. The connected Free organization has reached its two-active-project limit, so a second free project cannot be created. A Supabase dashboard session using a different identity had no organization membership; a second project in the connected organization would not fix that access mismatch.

The Firebase project has a live Firestore database and email/password plus anonymous Auth providers enabled. Live Firestore rules still deny all reads and writes; `firestore.rules.proposed` remains an emulator-tested draft. The `firebuddy-ops` service account has the Firebase Authentication Admin role, but its credential is not configured in Supabase, so `firebase-roles` cannot yet be deployed for use. Do not publish the proposed rules until trusted role provisioning and staging paths are ready.

## 3. Apply the SOS schema lock-down

Both repository SOS migrations have been applied to staging. The table has RLS enabled, zero policies, and no SELECT/INSERT/UPDATE table privileges for `anon` or `authenticated`. The lock-down migration adds the caller UID and prevents one Firebase UID from opening duplicate active alerts.

After applying, verify that anonymous and publishable-key clients cannot select, insert, or update `sos_alerts`. Confirm the Edge Function service role can perform those operations. Keep the table out of direct client reads and writes.

## 4. Configure and deploy Edge Functions

Deploy the Firebase-authenticated functions from `supabase/functions`. Existing provider functions use these server-side secrets where applicable:

- `FIRMS_MAP_KEY`
- `LOVABLE_API_KEY`
- `GOOGLE_MAPS_API_KEY`
- `GOOGLE_TRANSLATE_API_KEY`
- `FIREBASE_SERVICE_ACCOUNT` and `FIREBASE_BOOTSTRAP_ADMIN_EMAIL` for `firebase-roles`

Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Keep those values in Supabase’s server-side secret store; never place the service role key in a `VITE_` variable or client bundle. Set `FIREBASE_PROJECT_ID` only if the token verifier should use a project ID other than its current default.

The `sos-alerts` function is deployed to staging and active. Supabase gateway JWT verification is disabled because the function validates Firebase ID tokens itself. It rejects request bodies larger than 16 KiB, records SOS requests, returns staff-only alert lists, and enforces status transitions by verified staff role. It does not contact an emergency service. Other provider functions need their listed API secrets before they can be deployed and used.

All provider-backed Edge Functions should return HTTP 401 for invalid Firebase identity before checking provider configuration or calling an upstream API. JSON request bodies are bounded before parsing (16 KiB for most endpoints, 20 KB for role management, and 72 KB for translation batches). CI type-checks every function entrypoint so shared auth and request-handling changes are reviewed across the full backend.

## 5. Establish staff roles safely

Create the first staff account with email verification enabled. Set `FIREBASE_BOOTSTRAP_ADMIN_EMAIL` to that exact account, invoke the one-time bootstrap, then remove the bootstrap email secret. Verify that anonymous users and unverified accounts cannot list alerts or change roles. Review role claims after refreshing the user’s Firebase token.

## 6. Harden Firestore and dispatch

`firestore.rules` is the least-privilege deployment candidate; `firestore.rules.proposed` remains a review copy. `firebase.json` points to the canonical rules file and Firebase Hosting build output. Run `npm run test:rules` to check the canonical file with the Firebase Emulator Suite. The suite covers the incident lifecycle, station alert creation and acknowledgement, vehicle GPS ownership and bounds, dispatch approval and completion, append-only audit writes, cached emergency services, and owner-only emergency contacts. The live project still has deny-all rules. Publish the candidate only after the role service and first verified admin are ready, then exercise staging and verify unauthorized callers fail.

The external dispatch adapter remains intentionally unconfigured. A real dispatch provider, credentials, sandbox, operator workflow, and approval policy are still needed. Until that integration is authorized and verified, the app must not claim that a fire service was contacted or a vehicle was dispatched.

## 7. End-to-end acceptance

In a staging environment, verify: anonymous SOS creation with and without location permission; duplicate active SOS rejection; staff-only list access; allowed and rejected role/status transitions; dashboard refresh; disabled access to direct table CRUD; and that no provider call or dispatch occurs on invalid or expired Firebase tokens.

Production release still requires deployment, secrets, emulator and staging results, review of Firebase rules, and an operator-approved dispatch integration if real dispatch is required.



