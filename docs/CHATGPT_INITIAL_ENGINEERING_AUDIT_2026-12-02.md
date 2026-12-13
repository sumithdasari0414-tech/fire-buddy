# FireBuddy — Initial Connected-Repository Engineering Audit

Date: 2026-12-02
Target baseline: `main` at the time of review
Review branch: `chatgpt/security-audit-remediation`

## Scope and limits

This is a read-only source review plus a documentation-only change. No application code, Firebase project, Supabase project, secrets, production data, deployment, or live emergency workflow was changed. No local test runner or emulator is available through the GitHub connector, so no test/build result is claimed.

## Confirmed findings

### P0 — Public repository contains a tracked `.env` file

The repository is public and the root directory contains a tracked `.env` file (520 bytes). Its values were not copied into this report. Treat every credential in that file as exposed until reviewed. The repository owner should identify the variable names and providers, revoke/rotate any secret credentials, remove the file from version control, and keep only a sanitized `.env.example`. Rewriting Git history may be necessary if actual secrets were committed; coordinate this with the repository owner and all collaborators first.

The Firebase web configuration in `src/integrations/firebase/client.ts` is client configuration, not a server secret by itself. It still needs appropriate API restrictions and strict Firestore rules.

### P0 — Current Firestore rules are not least-privilege

`firestore.rules` permits public reads for operational collections including incidents, vehicles, alerts, emergency services, dispatches and audit logs. It permits any signed-in user to write incidents, vehicles and alerts, and to create/update dispatch records. Audit logs are publicly readable. These rules are not suitable for operational emergency data.

`firestore.rules.proposed` is a more restrictive proposal, but it is not evidence of deployed rules or verified authorization. It must be emulator-tested against every role and operation before any owner-approved publication. Do not publish it blindly: existing browser-side ingestion and writes may break.

### P1 — Incident mapper fabricates coordinates and assessments

In `src/integrations/firebase/incidents.ts`, missing GeoPoint location becomes latitude/longitude 0,0. Missing false-alarm score is replaced with a status-derived number, and spread prediction is always set to `moderate`. These values can be mistaken for real observations. Missing location and unassessed risk fields must remain explicitly unknown and must never be rendered as real map positions or measured assessments.

### P1 — SOS staff identity integration is absent

The security verification report says the SOS table has client access denied and that the Firebase staff identity is not integrated with the separate Supabase auth/database. The SOS panel must remain unavailable until a trusted backend verifies Firebase identity and role claims, or the feature is moved to a properly secured backend collection. Do not restore broad client access.

The checked-in SOS panel also contains direct client-side status updates and a dispatch-labelled action. Those controls must not be enabled as operational dispatch without a trusted authorization boundary and an approved, tested emergency-service integration.

### P1 — Test evidence is narrow and old relative to the current branch

The checked-in handover report records 11 tests passing and a successful build on 2026-12-01, but also records 27 lint problems (16 errors, 11 warnings), dependency audit findings, and no Firestore emulator, browser E2E, accessibility, or staging verification. These are historical report results, not a fresh verification of today's commit.

### P2 — Operational documentation and release evidence are incomplete

The handover document lists several expected consolidated release reports as missing. The README is only a generic placeholder. The project needs a maintained architecture overview, safe local setup instructions, environment-variable inventory (names only), data classification, role/permission matrix, and an evidence-based release checklist.

## Recommended dependency-ordered work

1. **Credential containment:** owner-led review and rotation of any actual secrets in the tracked `.env`; add safe ignore/example handling. Do not print secret values in issues, logs, PRs or chat.
2. **Security baseline:** build Firestore emulator tests for anonymous, ordinary authenticated, viewer, responder, dispatcher and admin cases; review Supabase RLS and Edge Function authorization. Keep SOS locked down.
3. **Data integrity:** replace fabricated incident location/risk defaults with explicit unknown states; update map, cards, filters and tests to handle missing coordinates safely.
4. **Lifecycle authorization:** enforce allowed state transitions server-side/rules-side, actor identity, dispatcher approval and append-only audit events. Client UI is not an authorization boundary.
5. **Quality gates:** resolve lint errors and dependency vulnerabilities with compatibility tests; run the full Vitest suite, TypeScript checks, production build, Firestore emulator tests and Playwright E2E in an isolated environment.
6. **Staging acceptance:** provision a separate staging project only with owner-approved credentials and synthetic test records; test backup/restore and observability.
7. **Production:** deployment, billing changes, publication of security rules, live emergency integrations, real notifications, and dispatch activation remain explicit owner-approval gates.

## Safety and release verdict

**NOT READY for real-world emergency dispatch or production launch based on this review.** This does not mean every feature is broken; it means the inspected repository evidence does not establish secure operational authorization, safe data integrity, complete test coverage, or staging acceptance. Keep real SOS intake, external dispatch and live responder notifications disabled until the relevant gates are independently verified.

## Change made in this branch

Only this audit document is added. Application code and `main` are unchanged. A subsequent code-remediation PR should be split into small, testable changes and must include fresh CI evidence.
