# Owner guide: staging configuration preflight

This workflow was added to reduce the amount of GitHub work the project owner must do. It validates the format and consistency of staging identifiers, then creates a staging-configured build and checks the existing bundle budget. **It does not deploy, contact providers, run migrations, alter cloud resources, send notifications or enable emergency functionality.**

## Before running it

An authorized owner must independently confirm that both projects are dedicated non-production staging projects. Do not use production project IDs or production credentials.

In the repository's GitHub interface:

1. Open **Settings → Secrets and variables → Actions → New repository secret**.
2. Add these three staging-only secrets:
   - `FIREBASE_STAGING_API_KEY`
   - `FIREBASE_STAGING_APP_ID`
   - `SUPABASE_STAGING_PUBLISHABLE_KEY`
3. Use values copied directly from the respective provider's staging project settings. Never put secret values in source files, workflow inputs, commits, issues or chat.
4. Open **Actions → Staging configuration preflight → Run workflow**.
5. Enter the verified Firebase staging project ID, Supabase staging project reference and matching Supabase HTTPS project URL.
6. Run the workflow and inspect the result. A failed run should be treated as a blocker; do not bypass it by substituting production values.

## What a pass proves

- The supplied Firebase project ID and Supabase project reference/URL have valid formats and are mutually consistent.
- Required staging build values were supplied through GitHub's secret store.
- The application can build with the explicit staging backend flag.
- The compressed JavaScript budget remains within the committed limits.

## What a pass does not prove

It does not prove that the project IDs belong to the owner, that the projects are isolated from production, that provider rules/RLS/grants are deployed correctly, that authentication works against hosted services, or that any backend is reachable. It does not deploy anything. Those require owner-controlled provider-console verification and separate synthetic integration testing.

## Safety requirements

- Keep the public demo on its default non-backend configuration.
- Keep SOS, live dispatch, responder tracking and emergency notifications disabled.
- Do not place service-role keys, Firebase Admin private keys, database passwords or provider access tokens in GitHub Actions secrets for this preflight. It needs only the Firebase browser configuration and Supabase publishable key.
- If any identifier cannot be independently confirmed as staging, stop and ask the project owner/provider administrator to verify it.
