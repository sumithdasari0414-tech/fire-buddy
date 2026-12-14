# FireBuddy

FireBuddy is a web application prototype for fire-incident information and related demonstrations. It is **not approved for operational emergency use**.

> **Safety status:** This is a non-operational demonstration. Do not use it to report a real emergency, dispatch responders, mobilize personnel, track callers, or send emergency notifications. Use the emergency services available in your area for real incidents.

## Current engineering status

- Consolidation work is maintained in [PR #9](https://github.com/sumithdasari0414-tech/fire-buddy/pull/9), which intentionally remains a draft.
- The trusted Firebase backend security foundation is maintained in [PR #16](https://github.com/sumithdasari0414-tech/fire-buddy/pull/16), also draft/open: authenticated, App-Check-protected read-only summaries and server-derived organization/station authorization are implemented; no operational mutation callable is exposed.
- The architecture review and prioritized gap register are in [docs/ARCHITECTURE_REVIEW_AND_GAP_REGISTER.md](docs/ARCHITECTURE_REVIEW_AND_GAP_REGISTER.md). It distinguishes implemented controls from integration gaps and owner-controlled release blockers.
- The full user-provided product brief is mapped requirement-by-requirement in [docs/MASTER_DEVELOPMENT_SPEC_TRACEABILITY.md](docs/MASTER_DEVELOPMENT_SPEC_TRACEABILITY.md), including the current evidence, demo-only areas, disabled features and owner-controlled blockers.
- Caller tracking, dispatch actions, fleet/GPS tracking, emergency-response recommendations, personal contact collection and staff administration are disabled in the public demo.
- Firebase and Supabase backends are disabled unless an owner-controlled staging build explicitly opts in.
- Client-side writes for incident lifecycle, dispatch, responder telemetry, station alerts, nearby-facility caching and personal emergency contacts are hard-disabled in this prototype, even when Firebase is configured. The incident lifecycle is read-only.
- Incident dashboard reads now pass through a typed repository boundary. Its active adapter intentionally returns unavailable until a bounded, privacy-minimized trusted incident-feed endpoint is implemented and tested; the browser does not fall back to direct Firestore reads.
- Incident records are not persisted in application-managed browser local storage; legacy cached incident data is cleared and provider errors are sanitized.
- Hosted staging, provider configuration, backup restoration, monitoring/alert routing and operational acceptance have not been completed.
- See [the Phase A–E release tracker](docs/PHASES_A_E_RELEASE_TRACKER.md) and [release-readiness assessment](docs/RELEASE_READINESS_2026-12-04.md) for evidence and blockers.

## Technology

- React 18 and TypeScript
- Vite
- Firebase Web SDK and Cloud Firestore
- Supabase client and Edge Functions
- Tailwind CSS and shadcn/ui
- Vitest and Testing Library
- Playwright browser smoke tests
- GitHub Actions for build, typecheck, unit tests, lint, bundle budgets, Firestore rules and Supabase migration checks

## Local development

The CI workflow pins Bun **1.4.5** and uses the committed lockfile.

```bash
bun install --frozen-lockfile
bun run dev
```

The development server prints its local URL in the terminal.

## Verification commands

```bash
bunx tsc -p tsconfig.app.json --noEmit
bun run test -- --reporter=dot
bun run build
bun run check:bundle
bun run lint
bunx playwright test
```

Firestore rules emulator and Supabase migration checks are separate GitHub Actions workflows. Repository tests do not replace hosted staging or a restore drill.

## Configuration and secrets

The browser clients read these environment variables:

- Supabase: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
- Firebase: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
- Optional Firebase metadata: `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_MEASUREMENT_ID`

Both browser backends require `VITE_FIREBUDDY_BACKEND_ENV=staging` in addition to complete configuration. Without this explicit staging opt-in, Firebase resolves to the isolated `demo-firebuddy-local` placeholder and Supabase resolves to loopback. Do not set the staging flag in a public demo or production build. Production backend activation is not approved by this repository.

Firebase Web API keys and Supabase publishable keys are client-visible identifiers, not authorization credentials. Server-only Edge Function configuration includes:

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

The shared middleware verifies token validity/revocation, verified email, staff role and a per-user quota. These controls are only effective after the owner deploys the matching code, configuration and server-side secrets to isolated staging and verifies them.

## Release policy

Do not merge or deploy based only on a green build. A controlled staging review must verify identity, authorization, Firestore rules, Supabase grants/RLS, provider behavior, failure recovery, browser/mobile usability, accessibility, monitoring and backup restoration. Operational emergency-response use requires a separate independent safety, privacy, security and operations approval.

No claim of zero defects or emergency-response safety is made by this repository.
