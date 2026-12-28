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

## 2. Restore backend access

The Supabase project configured in `supabase/config.toml` is `kamqkdgstmftravigdhn`. The connected account must be able to see this project before schema or function deployment can be checked. Do not create a replacement project without checking its cost and getting approval for any charge.

Firebase project ID used by the client and token verifier is `fire-buddy-f33c5`. Confirm that Firebase Auth providers, anonymous sign-in, email verification, and the project’s authorized domains are configured in the Firebase console.

## 3. Apply the SOS schema lock-down

Review and apply `supabase/migrations/20261228124652_secure_sos_alerts.sql` to a development project first. It removes the table’s public CRUD policies, adds the caller UID, grants table access only to the service role, and prevents a Firebase caller from opening duplicate active alerts.

After applying, verify that anonymous and publishable-key clients cannot select, insert, or update `sos_alerts`. Confirm the Edge Function service role can perform those operations. Keep the table out of direct client reads and writes.

## 4. Configure and deploy Edge Functions

Deploy the Firebase-authenticated functions from `supabase/functions`. Existing provider functions use these server-side secrets where applicable:

- `FIRMS_MAP_KEY`
- `LOVABLE_API_KEY`
- `GOOGLE_MAPS_API_KEY`
- `GOOGLE_TRANSLATE_API_KEY`
- `FIREBASE_SERVICE_ACCOUNT` and `FIREBASE_BOOTSTRAP_ADMIN_EMAIL` for `firebase-roles`

Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Keep those values in Supabase’s server-side secret store; never place the service role key in a `VITE_` variable or client bundle. Set `FIREBASE_PROJECT_ID` only if the token verifier should use a project ID other than its current default.

Deploy `sos-alerts` only after the migration succeeds. It accepts Firebase ID tokens, rejects request bodies larger than 16 KiB, records SOS requests, returns staff-only alert lists, and enforces status transitions by verified staff role. It does not contact an emergency service.

All provider-backed Edge Functions should return HTTP 401 for invalid Firebase identity before checking provider configuration or calling an upstream API. JSON request bodies are bounded before parsing (16 KiB for most endpoints, 20 KB for role management, and 72 KB for translation batches). CI type-checks every function entrypoint so shared auth and request-handling changes are reviewed across the full backend.

## 5. Establish staff roles safely

Create the first staff account with email verification enabled. Set `FIREBASE_BOOTSTRAP_ADMIN_EMAIL` to that exact account, invoke the one-time bootstrap, then remove the bootstrap email secret. Verify that anonymous users and unverified accounts cannot list alerts or change roles. Review role claims after refreshing the user’s Firebase token.

## 6. Harden Firestore and dispatch

`firestore.rules.proposed` is a review draft. Run `npm run test:rules` to check it with the Firebase Emulator Suite. The suite covers the incident lifecycle, station alert creation and acknowledgement, vehicle GPS ownership and bounds, dispatch approval and completion, append-only audit writes, cached emergency services, and owner-only emergency contacts. Keep the live rules unchanged until the deployed app paths are confirmed in staging and unauthorized callers fail.

The external dispatch adapter remains intentionally unconfigured. A real dispatch provider, credentials, sandbox, operator workflow, and approval policy are still needed. Until that integration is authorized and verified, the app must not claim that a fire service was contacted or a vehicle was dispatched.

## 7. End-to-end acceptance

In a staging environment, verify: anonymous SOS creation with and without location permission; duplicate active SOS rejection; staff-only list access; allowed and rejected role/status transitions; dashboard refresh; disabled access to direct table CRUD; and that no provider call or dispatch occurs on invalid or expired Firebase tokens.

Production release still requires deployment, secrets, emulator and staging results, review of Firebase rules, and an operator-approved dispatch integration if real dispatch is required.


