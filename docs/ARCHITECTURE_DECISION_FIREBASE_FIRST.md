# Architecture decision: Firebase-first backend

**Status:** Accepted direction for repository planning; implementation migration in progress.
**Decision date:** 2026-12-27
**Decision owner:** Project owner confirmation recorded in the project conversation; formal organization sign-off remains required for operational use.

## Context

The project owner clarified that FireBuddy was initially created with a Firebase account and the Firebase project `fire-buddy-f33c5`. Supabase was introduced later during development and was not part of the initial project setup. The connected Supabase account currently exposes no accessible project, and repository configuration contains a Supabase project reference that conflicts with a previously recorded candidate ID.

The repository nevertheless contains six Supabase Edge Functions. Five proxy map, places, FIRMS and translation provider requests; one manages Firebase staff roles. The browser also contains a generated Supabase client and the Supabase SDK dependency. Therefore Supabase is currently a code-level dependency even though it is not confirmed as an owner-provisioned backend.

## Decision

1. Firebase is the canonical backend and source of truth for identity, authorization, Firestore data, trusted server logic and audit records.
2. Do not create or require a Supabase project merely to satisfy historical task wording.
3. Do not deploy, delete, or mutate any hosted Supabase or Firebase resource as part of this repository-only migration.
4. Migrate each still-used Supabase Edge Function to a Firebase Cloud Function or another explicitly owner-approved Firebase-native service.
5. Reuse the existing canonical Firebase staff-membership authorization, App Check policy, bounded payload validation, privacy-minimized logging, rate limiting and server-side secret handling.
6. Remove the browser Supabase client, generated Supabase schema, SDK dependency, Supabase environment variables, Edge Function source and project configuration only after all callers have been migrated and repository searches/tests prove they are unused.
7. The `firebase-roles` function must not be ported as-is until its role grant/revoke authority is reconciled with canonical Firestore membership and independently reviewed.

## Migration sequence

- Inventory every browser import and invocation of the Supabase client and Edge Functions.
- Extract provider request/response contracts and deterministic validation into runtime-neutral modules.
- Port provider proxies one at a time to Firebase Functions with Firebase ID-token verification, canonical active membership, App Check, role allowlists, quotas, request bounds, timeouts and secret-manager configuration.
- Add handler-level mocked tests for authentication denial, authorization denial, malformed payloads, quotas, provider timeouts, provider errors and malformed responses.
- Replace each browser caller with a typed Firebase callable/client adapter; preserve unavailable/stale/error states and never label unverified data as live.
- Run unit, emulator, security, browser and synthetic end-to-end tests.
- Remove Supabase source/config/dependencies after the migration is complete and exact-head checks pass.
- Verify the actual Firebase project only after the Firebase connector is connected. The existing project `fire-buddy-f33c5` is production and is not a staging environment.

## Non-goals and safety constraints

- This decision does not authorize production deployment or real emergency operations.
- SOS intake, dispatch, responder mobilization, caller tracking, emergency chat, evidence upload and external notifications remain disabled until their own approved policy, staging and independent review gates pass.
- AI or provider output may inform a human review process but must not authorize dispatch, jurisdiction, evacuation or emergency action.
- A Firebase project ID alone is not proof of access, configuration correctness, deployed rules, backups or staging isolation.

## Consequences for the task registers

- Supabase project restoration and hosted Supabase configuration tasks are replaced by the Firebase-first migration work above; they must not be reported as complete until the Supabase runtime dependency has actually been removed or explicitly retained by a new owner decision.
- The Firebase-authenticated Supabase identity bridge is no longer a target architecture requirement.
- Handler-level tests remain required for any provider endpoints that are retained during migration.
- Production Firebase rule verification, staging, backup/restore, policy approval and independent reviews remain separate external gates.
