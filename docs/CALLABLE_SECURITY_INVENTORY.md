# FireBuddy callable security inventory

**Scope:** static source review of `functions/src/index.ts` and its imported authentication, authorization and App Check policies at PR #43 head.
**Not a deployment attestation:** this inventory does not prove that these functions are deployed, configured correctly in Firebase, or reachable in a hosted project.

## Callable export inventory

All 13 exported callables are declared with Firebase Functions v2 `onCall` and configure:

```ts
enforceAppCheck: shouldEnforceAppCheck(process.env)
```

The policy returns true except when `FUNCTIONS_EMULATOR === 'true'`. This is source-level configuration; hosted enforcement still requires deployment and environment verification.

| Callable | Intended behavior | Authentication / authorization boundary | Feature gate |
|---|---|---|---|
| `getMyStaffContext` | Read own canonical staff context | Verified Firebase token with revocation check; Auth user re-read; canonical membership | None |
| `getAuthorizedIncidentSummary` | Read minimal incident DTO | Shared staff authentication, membership and resource-scope authorization | None |
| `getAuthorizedStationSummary` | Read minimal station DTO | Shared staff authentication, membership and resource-scope authorization | None |
| `getAuthorizedVehicleSummary` | Read minimal vehicle DTO | Shared staff authentication, membership and resource-scope authorization | None |
| `getAuthorizedAlertSummary` | Read minimal alert DTO | Shared staff authentication, membership and resource-scope authorization | None |
| `getAuthorizedDispatchSummary` | Read minimal dispatch DTO | Shared staff authentication, membership and resource-scope authorization | None |
| `getAuthorizedIncidentSources` | Read bounded source DTOs after incident authorization | Shared staff authentication, membership and incident resource-scope authorization | None |
| `listPendingDuplicateCandidates` | Read scoped duplicate-review queue | Default-off gate; verified staff context; dispatcher/admin role and scoped repository | `FIREBUDDY_DUPLICATE_REVIEW_ENABLED` |
| `createDuplicateCandidate` | Create advisory duplicate candidate | Default-off gate; verified staff context; dispatcher/admin role; transaction policy | `FIREBUDDY_DUPLICATE_REVIEW_ENABLED` |
| `reviewDuplicateCandidate` | Record human duplicate review | Default-off gate; verified staff context; dispatcher/admin role; transaction policy | `FIREBUDDY_DUPLICATE_REVIEW_ENABLED` |
| `submitCitizenSos` | Persist citizen report only | Citizen-specific helper verifies ID token with revocation check, re-reads Auth user, rejects disabled/mismatched accounts and anonymous provider; does not require staff role or verified email | `FIREBUDDY_CITIZEN_SOS_INTAKE_ENABLED` |
| `executeAuthorizedIncidentCommand` | Incident state mutation | Default-off gate; verified staff context; canonical membership; command policy | `FIREBUDDY_OPERATIONAL_COMMANDS_ENABLED` |
| `executeAuthorizedDispatchCommand` | Dispatch state mutation | Default-off gate; verified staff context; canonical membership; command policy | `FIREBUDDY_OPERATIONAL_COMMANDS_ENABLED` |

## Confirmed source-level controls

- Staff authentication calls Firebase Admin `verifyIdToken(token, true)`, enabling revocation checking.
- Staff authentication re-reads the Firebase Auth user and rejects disabled users.
- The currently approved staff sign-in provider is explicitly restricted to Firebase email/password.
- Staff membership is loaded from the canonical server-side membership repository.
- Read-only resource callables use the shared authorization boundary.
- Operational incident and dispatch mutations are protected by exact-string default-off environment gates.
- Duplicate review callables are protected by a separate default-off gate.
- Citizen SOS is also default-off and is described as report persistence, not dispatch.
- Citizen authentication now uses a separate policy: token revocation is checked, the Auth user is re-read, disabled accounts are rejected, and anonymous sessions are rejected without imposing staff-only verified-email requirements.
- Every callable applies bounded payload validation before endpoint-specific database access; see `functions/src/callablePayload.ts`.

## Findings and blockers

1. **Citizen authentication source controls are implemented.** The citizen-specific helper checks revocation, current Auth user status and anonymous provider, with synthetic tests. The SOS feature flag remains default-off; hosted behavior still needs isolated staging verification.
2. **App Check is not a substitute for user authorization.** It protects callable invocation but does not establish department ownership, staff role or station scope.
3. **Hosted enforcement is unverified.** Static source review cannot prove deployed function options or project environment values.
4. **Supabase preview is not available on this PR.** GitHub's Supabase check reports preview branching disabled in project integration settings. The connector also previously returned permission denied for the project. No Supabase project changes were made.
5. **No operational release approval.** No production deployment, staging E2E, backup/restore drill or independent emergency-response review is evidenced here.

## Required follow-up

- Verify the citizen authentication boundary through callable-level integration tests in isolated Firebase staging, including revoked tokens, disabled users, anonymous sessions and missing authorization headers.
- Verify App Check in a separate staging Firebase project.
- Keep citizen SOS and operational command gates disabled until the above controls and independent reviews pass.
