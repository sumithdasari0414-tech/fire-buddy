# FireBuddy

FireBuddy is a web application prototype for fire-incident information, staff-facing dashboards, mapping and related workflows. The current consolidation branch is being hardened and verified; it is **not approved for operational emergency use**.

> **Safety status:** Treat this build as a non-operational demonstration. Do not use it to report a real emergency, dispatch responders, mobilize personnel, track callers, or send real emergency notifications. Use the emergency services available in your area for real incidents.

## Current engineering status

- Consolidation work is maintained in [PR #9](https://github.com/sumithdasari0414-tech/fire-buddy/pull/9).
- The PR intentionally remains a draft while exact-commit CI, independent review and controlled staging acceptance are completed.
- Firebase/Supabase code and configuration in the repository do not mean hosted infrastructure has been deployed or verified.
- SOS browser access is locked pending a separately reviewed trusted identity and authorization workflow.
- See [the Phase A–E release tracker](docs/PHASES_A_E_RELEASE_TRACKER.md) for evidence and remaining acceptance gates.
- See [Phase A backend security notes](docs/PHASE_A_BACKEND_SECURITY_IMPLEMENTATION.md) for the current authentication boundary and deployment dependencies.

## Technology

- React 18 and TypeScript
- Vite
- Firebase Web SDK and Cloud Firestore
- Supabase client and Edge Functions
- Tailwind CSS and shadcn/ui
- Vitest and Testing Library
- GitHub Actions for build, typecheck, unit tests, lint and backend policy/migration checks

## Local development

The CI workflow pins Bun **1.4.5** and uses the committed lockfile.

```bash
bun install --frozen-lockfile
bun run dev
```

The development server prints its local URL in the terminal.

## Verification commands

Run the same primary checks used by the repository CI:

```bash
bunx tsc -p tsconfig.app.json --noEmit
bun run test -- --reporter=dot
bun run build
bun run lint
```

Firestore rules emulator and Supabase migration checks are separate GitHub Actions workflows. A local frontend build does not replace those checks or a hosted staging test.

## Configuration and secrets

The browser application reads these Vite variables for Supabase:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Firebase Web SDK configuration is currently declared in `src/integrations/firebase/client.ts`. Firebase Web API keys and Supabase publishable keys are client-visible identifiers, not authorization credentials. Restrict browser keys to the required APIs and origins where supported; never treat a publishable key as staff identity.

Server-only Edge Function configuration includes:

- `FIREBASE_SERVICE_ACCOUNT` — Firebase Admin service-account JSON, stored only in the Supabase Edge Function secret store.
- `FIREBASE_BOOTSTRAP_ADMIN_EMAIL` — designated account for the controlled first-admin bootstrap.

Never put service-account JSON, private keys, provider secrets or privileged database keys in `VITE_*` variables, source files, client bundles, issue comments or logs. Local environment files are ignored by Git; do not commit them.

## Security architecture notes

Five Supabase Edge Functions use shared Firebase ID-token verification because their Supabase gateway JWT check is disabled to accept Firebase bearer tokens:

- `compute-route`
- `route-matrix`
- `nearby-emergency-services`
- `fetch-firms-fires`
- `translate-ui`

The shared middleware verifies token validity/revocation, verified email, staff role and a per-user quota. It fails closed if Firebase Admin configuration or the quota store is unavailable. These controls are only effective in a hosted environment after the matching function code, Supabase configuration and server-side secrets are deployed together and tested.

## Release policy

Do not merge or deploy based only on a green build. A controlled staging review must verify identity, authorization, Firestore rules, Supabase grants/RLS, provider behavior, failure recovery, browser/mobile usability, accessibility, monitoring and backup restoration. Production use requires separate owner approval and operational procedures.

No claim of zero defects or emergency-response safety is made by this repository.
