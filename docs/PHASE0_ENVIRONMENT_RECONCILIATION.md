# Phase 0 — Environment and permissions reconciliation

**Status:** repository-side guardrails implemented on the development branch. Hosted environment ownership and deployment configuration remain unresolved.
**Deployment:** none. No Firebase or Supabase project was accessed or changed.
**Data:** synthetic/local tests only.

## Environment inventory

| Layer | Repository evidence | Current disposition |
|---|---|---|
| Firebase web client | src/integrations/firebase/client.ts and config.ts | Explicit staging opt-in; incomplete config falls back to local demo |
| Firebase project | fire-buddy-f33c5 is the confirmed production project | Now blocked by the browser staging resolver |
| Firebase emulator | firebase.json configures Auth, Firestore and Functions local ports | Use synthetic data only |
| Firestore browser rules | firestore.rules | Deny all |
| Storage browser rules | storage.rules | Deny all |
| Firebase Functions | Node 22 trusted backend package | Repository code only; deployment not verified |
| Supabase runtime | src/integrations/supabase/config.ts | Hosted staging now requires URL, publishable key, explicit staging opt-in and matching project reference |
| Supabase CLI target | supabase/config.toml currently names kamqkdgstmftravigdhn | Unresolved; do not link, migrate or deploy until project owner confirms |
| Supabase project previously supplied | mfjletoyhxipmqltzpwx | Evidence of a supplied project reference, not proof that it is the intended CLI or runtime target |

## Environment rules

### Local development
- Use Firebase Emulator Suite with a dedicated demo project ID.
- Use local Supabase only when intentionally running its local stack.
- Use synthetic users, organizations, stations, incidents and vehicles.
- Do not import production records into emulators.

### Hosted staging
- No isolated hosted Firebase staging project has been confirmed.
- Do not set VITE_FIREBUDDY_BACKEND_ENV=staging until the project owner supplies an isolated Firebase project and web app configuration.
- Firebase staging config must use a project-matched Auth domain. The known production project ID is rejected by the browser runtime resolver.
- Hosted Supabase configuration must provide VITE_SUPABASE_PROJECT_REF; it must match the URL host exactly.
- supabase/config.toml must be reconciled separately before any Supabase CLI operation. The runtime URL and CLI project target must be intentionally aligned.
- No staging deployment is authorized by this document.

### Production
- The existing Firebase project is production-critical and is not an acceptable test environment.
- Browser Firestore and Storage rules remain deny-all in this branch.
- No Functions deployment, rules deployment, schema migration, data write or external notification is authorized.

## Required browser environment variables

| Variable | Required condition | Notes |
|---|---|---|
| VITE_FIREBUDDY_BACKEND_ENV | Exact value staging | Explicit opt-in; not an approval to deploy |
| VITE_FIREBASE_API_KEY | Hosted Firebase staging | Browser-visible Firebase web config |
| VITE_FIREBASE_AUTH_DOMAIN | Hosted Firebase staging | Must match the configured project |
| VITE_FIREBASE_PROJECT_ID | Hosted Firebase staging | Must not be fire-buddy-f33c5 |
| VITE_FIREBASE_APP_ID | Hosted Firebase staging | Web app ID from the same staging project |
| VITE_FIREBASE_APP_CHECK_SITE_KEY | Before deployed callable use | Public reCAPTCHA site key; configure allowed domains |
| VITE_SUPABASE_URL | Hosted Supabase staging | HTTPS project URL |
| VITE_SUPABASE_PUBLISHABLE_KEY | Hosted Supabase staging | Publishable/anon key only |
| VITE_SUPABASE_PROJECT_REF | Hosted Supabase staging | Must exactly match the project URL subdomain |

Never put Admin SDK credentials, service-account JSON, private keys, database passwords, access tokens or other secrets in any VITE_* variable, browser bundle, repository file or chat.

## Permissions reconciliation

- Browser Firestore and Storage access remains denied until a separate ownership-aware rules design is tested and approved.
- Trusted Functions use Firebase Admin SDK and therefore must enforce authorization in server code; Security Rules do not protect Admin SDK calls.
- Staff identity is Firebase email/password, verified email, non-anonymous provider, valid non-revoked token and non-disabled Auth user.
- Staff role and organization/station scope come from exactly one active canonical membership at organizations/{organizationId}/staff/{uid}, resolved server-side.
- Missing, suspended, revoked, malformed or ambiguous membership fails closed.
- Client-visible role state now comes from the getMyStaffContext trusted callable, not directly from a custom claim. This is a UI projection only; each protected backend operation must still authorize independently.
- Citizen/anonymous identities must not inherit staff roles or access staff endpoints.
- Vehicle ownership is not inferred from a token claim in the staff UI.

## Outstanding owner decisions

1. Confirm whether mfjletoyhxipmqltzpwx is the intended Supabase project for this codebase.
2. Confirm whether kamqkdgstmftravigdhn is a legacy CLI target, a separate environment, or an intended deployment target.
3. Provision and identify an isolated Firebase staging project. None is currently confirmed.
4. Confirm canonical organization/staff/station membership ownership and account bootstrap procedure.
5. Confirm App Check registration, Functions region, Supabase Edge Function deployment state and approved secret-management path.

Until these are resolved, keep hosted backends disabled and use emulators. Do not run Supabase link/push/deploy or Firebase deploy commands against production.