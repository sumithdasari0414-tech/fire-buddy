# Phase 1 — Security remediation and development foundation

**Status: IN PROGRESS — repository changes only.**  
**Scope:** non-operational demonstration using synthetic data.  
**No hosted Firebase/Supabase settings, secrets, billing, deployments, or production data were changed.

## Implemented in this change set

### 1. Firestore client write boundary
- Deny all client writes to incidents, dispatches, vehicles, station alerts, emergency-service cache, stations, sources, audit logs, and emergency contacts.
- Keep SOS and unknown collections denied by default.
- Retain read access only for verified, non-anonymous staff claims on demo collections; audit reads are limited to dispatcher/admin claims.
- This rule is intentionally stricter than the previous role-based write rules. Client-side guards are not an authorization boundary.
- Keep the same policy in `firestore.rules` and `firestore.rules.proposed`.

### 2. Audit integrity boundary
- Firestore rules now deny every client write to `auditLogs`, preventing a modified browser client from forging actor identity, timestamps, event details, or duplicate events.
- A trusted server-side audit writer must be implemented and tested before any future operational workflow can be considered. No such workflow is enabled by this change.

### 3. Negative authorization tests
- Replaced the previous emulator expectations that allowed responders/dispatchers/admins to write operational records.
- Added explicit denial cases for incident creation and lifecycle mutation, dispatch approval, station registry writes, vehicle telemetry, alerts, emergency-service cache, forged audit events, emergency contacts, anonymous writes, and SOS access.
- Retained positive read tests for verified staff and negative read tests for anonymous, unverified, and unroled accounts.

## Required verification
The Firestore emulator workflow must pass on the exact commit containing these changes. A local/emulator test result is not evidence that the hosted Firebase rules have been deployed.

## Remaining Phase 1 work

- Replace client audit writes with an explicit server-only audit API and make role changes/audit events failure-safe and idempotent.
- Review and harden every Supabase Edge Function and Firebase Admin operation, including role-update partial failures, replay/idempotency and provider-specific input contracts.
- Add direct API authorization tests for every function and cross-user/role read isolation tests.
- Confirm the Supabase project reference and environment mapping with the owner; do not infer staging from naming or URL format.
- Add required GitHub branch protection and review gates after confirming the owner’s intended reviewer/maintainer model.
- Reconcile repository rules with the owner-reported deployed Firebase deny-all rules. Hosted state remains unverified and unchanged.
- Complete dependency, secrets/history, privacy, logging and configuration reviews on the exact accepted SHA.

## Safety and deployment conditions

- Do not deploy these repository rules automatically.
- Do not merge or deploy until exact-head checks pass and the owner reviews the diff.
- Keep live SOS, dispatch mutation, responder tracking, caller identity/location, emergency notifications, and real-person data disabled.
- Any future server-side write service requires isolated staging, synthetic fixtures, independent security/privacy review, and separate explicit authorization.

### 4. Staff role-change audit ordering
- The Firebase role-management function now appends a server-side audit intent before changing a user's custom claims.
- First-admin bootstrap follows the same intent-before-privilege-change order.
- A separate completion event is appended after claims are changed and refresh tokens are revoked. A missing completion event leaves a durable intent record for operator reconciliation.
- This reduces unaudited privilege-change risk but does not make Firebase Auth and Firestore a single atomic transaction. The operator must reconcile any incomplete intent before retrying.

### 5. Browser audit writer disabled
- The browser-side `writeAuditLog` API now rejects immediately with an explicit server-only error. It no longer attempts a Firestore write or silently swallows authorization failures.
- The audit feed remains read-only in the client.
- A Vitest regression test asserts that browser audit creation fails closed.

### 6. Tested role-change sequencing
- Extracted the sequence into a shared helper used by staff-role assignment and first-admin bootstrap.
- Deno tests cover normal ordering, intent-write failure, claim-update failure, and token-revocation failure.
- The Supabase Edge policy workflow now runs these tests.

### 7. CI trigger corrections
- The Firestore emulator workflow now watches changes to the active `firestore.rules` file on pull requests and main, not only the proposed rules file.
- The Edge policy workflow includes the new audited-role-change tests.

## Phase 1 acceptance ledger

| Requirement | Repository status | Evidence / limitation |
|---|---|---|
| Deny browser writes to operational Firestore collections | Implemented | `firestore.rules` denies client writes; emulator suite checks create/update attempts |
| Server-only audit event creation | Implemented for client boundary | Browser writer rejects; role-management function writes through Admin SDK |
| Audit sequencing on staff-role changes | Implemented and unit-tested | Intent → claims → token revocation → completion; not an atomic cross-service transaction |
| Supabase staff token/role gate | Existing middleware reviewed | Firebase Admin verifies token with revocation check; verified email, custom role, per-function rate limit, bounded request body |
| Endpoint input validation | Existing implementations reviewed | Coordinate/range/count/text validations present; endpoint-level authenticated integration tests still required |
| Cross-user / station-level read isolation | Not accepted | Current verified-staff reads are broad; a data-ownership matrix and schema-backed rules are needed before safely narrowing reads |
| Supabase environment identity | Owner verification required | Repository pins project ref `kamqkdgstmftravigdhn`; hosted project purpose cannot be inferred from this value |
| Hosted Firebase/Supabase configuration | Not verified | No authenticated hosted configuration was changed or inspected |
| GitHub branch protection / required reviews | Not configured by this change | The available GitHub connection can inspect but cannot administer repository protection settings |
| Full secret/history review | Not complete | Prior audit sampled current and selected historical `.env` states; no complete history-wide secret scan has been performed |
| Hosted migration/deployment/backup/monitoring | Not part of repository implementation | Requires separate owner-authorized hosted verification |

## Explicit residual risks and gates

1. **Read isolation:** current rules permit all verified staff roles to read each demo record in the listed collections. Do not use real personal, caller, or responder data. Before any real-data use, define owner/station relationships and enforce them in rules and trusted server queries.
2. **Audit idempotency:** the role-change flow records intent and completion as separate append-only events. The intent event makes partial failure visible, but there is no cross-service atomic transaction or request-id deduplication. Operators must reconcile incomplete intents before retrying.
3. **Role assignment integration:** the Deno tests exercise the sequencing helper and pure authorization policy. They do not connect to a live Firebase Auth tenant or Supabase project.
4. **Branch governance:** require pull-request review and the relevant CI, Firestore emulator, Edge policy, migration and dependency checks on the default branch before merge. This must be enabled by a repository administrator.
5. **Environment mapping:** an owner must confirm the Supabase project reference is the intended isolated development/staging project before any deployment or migration.
6. **Hosted rules drift:** reconcile the owner-reported deployed deny-all Firebase rules with the repository rules through a separately reviewed deployment process. This PR does not change deployed rules.

**Phase 1 is not eligible for final acceptance until the exact-head workflows pass and the owner-only gates above are resolved or explicitly accepted as non-operational-demo limitations.**
