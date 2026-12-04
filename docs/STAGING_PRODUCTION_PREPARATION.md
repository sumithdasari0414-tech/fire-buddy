# FireBuddy — Staging and Production Preparation Runbook

**Status:** preparation only; no environment has been deployed or changed by this document.

## 1. Environment separation

Maintain distinct development, staging and production Firebase/Supabase projects. Never reuse production caller, incident, contact or responder data in development or staging. Keep environment values out of Git and out of client-visible logs.

The browser clients now require the explicit build-time flag `VITE_FIREBUDDY_BACKEND_ENV=staging` before either Firebase or Supabase can connect. Without that flag, Firebase resolves to the isolated `demo-firebuddy-local` placeholder and Supabase resolves to loopback. A complete URL/key pair alone must not activate a backend. The owner must set this flag only in an isolated staging build after verifying both project identifiers; do not set it in a public demo or production build.

## 2. Credential response

The repository previously contained a tracked root environment file. Its removal from the current branch does not erase Git history or revoke values already exposed. The repository/account owner must:

1. Identify each affected provider without copying values into chat, issues or logs.
2. Revoke or rotate any value that is still active or could grant access.
3. Review provider access logs and usage for unexpected activity.
4. Store replacements in the relevant provider's secret manager.
5. Coordinate Git-history cleanup with all collaborators before rewriting shared history.
6. Confirm no replacement secret is present in commits, build artifacts, source maps or client bundles.

## 3. Staging deployment sequence

The public demo must remain on the default backend-disabled configuration. Staging activation is a separate owner-controlled build, not a public toggle or client-side setting.

1. Confirm the target staging project IDs and named owner.
2. Configure only staging secrets and provider quotas.
3. Apply database migrations to a disposable database first, then staging.
4. Deploy Firestore rules to staging only after the app workflow matrix passes.
5. Deploy Edge Functions with explicit authentication, authorization, payload limits, timeouts and rate limits.
6. Verify effective RLS, table grants, policies and Realtime publication state from the hosted staging project.
7. Verify the Firebase-to-Supabase token bridge using synthetic accounts for each role and negative cases.
8. Run integration, browser/mobile E2E, accessibility, performance and recovery tests.
9. Verify monitoring, alert routing, backup and restore.
10. Record the exact commit SHA, migration versions, function versions, test reports and owner sign-off.

## 4. Production release sequence

Production deployment requires the account owner and designated operational owner to approve the exact release commit. Use a controlled rollout with a documented rollback trigger. Do not enable emergency workflows as part of a routine web release.

## 5. Emergency workflow gate

SOS intake, caller tracking, responder mobilization, external dispatch and emergency notifications remain disabled until a separate operational acceptance process proves:

- provider authorization and verified contracts;
- trusted server-side identity and role enforcement;
- auditability, idempotency, retries and failure reconciliation;
- privacy, retention and access controls;
- human review, escalation and fallback procedures;
- end-to-end drills with the relevant authorized organizations.

A demo label, test pass or successful deployment is not evidence that an emergency-response workflow is operationally safe.


## 6. Staging acceptance evidence pack

Before any staging deployment, record the owner-approved project identifiers (never secret values), environment variable names, build SHA, migration versions, Firestore rules revision and Edge Function versions. Verify the Firebase project ID and Supabase project URL independently in the provider consoles. A staging environment flag alone is not proof of isolation.

After deployment, attach:
- effective Firestore rules and role-based emulator plus hosted negative-test results;
- Supabase RLS, grants, policies and Realtime publication inspection;
- Firebase token tests for expired, revoked, anonymous, unverified and wrong-role accounts;
- provider contract tests for timeout, quota, malformed response and partial failure;
- synthetic browser/integration E2E results;
- sanitized monitoring samples and a received test alert;
- backup schedule evidence and a completed restore drill;
- privacy/security reviewer findings and named remediation owners.

Do not deploy to an unidentified project or infer staging identity from a branch name, environment variable or historical CLI link. If the owner cannot independently confirm the target, stop before deployment.
