# FireBuddy

FireBuddy is a fire-response dashboard with citizen SOS reporting. Firebase provides staff authentication and operational Firestore data. Supabase Edge Functions provide the SOS API and protected provider integrations.

## Local setup

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env` and keep the Supabase project URL and publishable key in the `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` variables.
3. Start the app with `npm run dev`.

The Firebase web configuration in `src/integrations/firebase/client.ts` is public client configuration. Do not put a Firebase Admin credential, Supabase service-role key, or provider API key in a `VITE_` variable or in the browser bundle.

## Checks

```sh
npm test
npm run test:rules
npm run lint
npm run build
```

The Firestore rules emulator tests use the canonical `firestore.rules` file. These tests do not publish rules to Firebase.

## Firebase deployment

The Firebase project default is `fire-buddy-f33c5`. Sign into the Firebase CLI with an authorized project account before deployment.

Deploy the static app to Firebase Hosting:

```sh
npm run deploy:hosting
```

Publish the least-privilege Firestore rules only after the trusted staff role function and first verified admin are configured:

```sh
npm run deploy:firestore-rules
```

Hosting uses the free Firebase Hosting service and rewrites app routes to `index.html`. Firestore rules permit operational access only to verified accounts with server-issued staff roles; anonymous users can access only their own emergency-contact records.

## Backend status and secrets

The active free Supabase staging project is documented in `docs/BACKEND_COMPLETION_RUNBOOK.md`. Its SOS table is service-role-only and the `sos-alerts` function is deployed.

The role-management Edge Function requires `FIREBASE_SERVICE_ACCOUNT` and a designated `FIREBASE_BOOTSTRAP_ADMIN_EMAIL` in Supabase Edge Function secrets. Provider integrations require their own server-side API keys. Keep each secret in the relevant provider dashboard; never commit it or send it in chat. Review the backend runbook before enabling dispatch or accepting real emergency traffic.

