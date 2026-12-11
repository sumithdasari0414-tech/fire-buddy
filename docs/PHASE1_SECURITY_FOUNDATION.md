# Phase 1 — Security remediation and development foundation

**Repository implementation: substantially completed; final acceptance is blocked on owner-only and exact-head verification gates.**  
**Scope:** non-operational FireBuddy demonstration with synthetic data only.  
**No hosted Firebase/Supabase settings, secrets, billing, production data, or deployments were changed.**

## Implemented

### 1. Firestore authorization boundary
- `firestore.rules` and `firestore.rules.proposed` deny all client writes to incidents, dispatches, vehicles, stations, alerts, emergency-service cache, audit logs, and emergency contacts.
- SOS and unknown collections remain denied by default.
- Verified, non-anonymous staff can read the listed demo collections; dispatcher/admin claims are required to read audit logs.
- The emulator test suite checks anonymous/unverified/unroled denial, allowed demo reads, audit-feed read restrictions, direct create/update denials, forged audit attempts, emergency-contact denial, and SOS denial.
- The emulator workflow now watches the active rules file on pull requests and main.

### 2. Audit-write boundary and staff-role changes
- Browser-side `writeAuditLog` rejects immediately with an explicit server-only error. It no longer attempts Firestore writes or silently treats failed audit writes as success.
- Firebase role-management and first-admin bootstrap write a server-side intent event before changing custom claims, revoke refresh tokens, then append a completion event.
- The shared sequencing helper has Deno tests for successful ordering, intent-write failure, claim-update failure, and token-revocation failure.
- The Edge policy workflow runs the new tests.
- This sequence is not a transaction across Firebase Auth and Firestore. A missing completion event requires operator reconciliation before retrying.

### 3. Supabase Edge authorization review
The existing shared middleware was reviewed:
- Firebase Admin verifies ID tokens with revocation checking enabled.
- Anonymous accounts, unverified email addresses, missing/unknown roles, and roles outside each endpoint allowlist are denied.
- Per-user/per-function rate limiting fails closed if its backing store is unavailable.
- Request body size is bounded before endpoint parsing.
- Provider functions use role-specific gates and bounded input validation for coordinates, radii, result counts, days, and translation inputs.

**Limitation:** these are repository-level controls and shared policy tests. They do not prove the hosted Firebase Admin credentials, Supabase secrets, deployed function configuration, or real Firebase Auth token behavior. Dedicated isolated-project endpoint integration tests remain required.

### 4. Dependency security remediation
- The dependency audit identified `websocket-driver@0.8.2` through Firebase's transitive dependency tree, with two high-severity advisories.
- Added a package override to require `websocket-driver@^0.8.3`.
- The existing gated dependency-remediation workflow regenerated `bun.lock`, then passed typecheck, unit tests, lint, build, production dependency audit, and full dependency audit before committing the updated lockfile.
- Remediation workflow run: [GitHub Actions run 48812429213](https://github.com/sumithdasari0414-tech/fire-buddy/actions/runs/48812429213).

### 5. CI and documentation
- CI includes the shared audited-role-change tests.
- Firestore emulator workflow watches the active `firestore.rules` file.
- This document records implemented controls and residual acceptance gates.

## Phase 1 acceptance ledger

| Requirement | Status | Notes |
|---|---|---|
| Deny browser writes to operational Firestore collections | Implemented in repository | Emulator tests passed on earlier Phase 1 SHA; exact latest SHA checks still require approval/result |
| Prevent browser-forged audit events | Implemented in repository | Client writer rejects; Firestore rules deny client writes |
| Server-side role-change audit sequencing | Implemented and unit-tested | Intent → claims → token revocation → completion |
| Supabase shared staff authorization | Reviewed; existing controls retained | Isolated hosted integration tests remain |
| Provider input validation and rate limiting | Reviewed; existing controls retained | Per-function contract tests still need expansion |
| Record/station-level read isolation | Not implemented | Current staff read permissions are broad; a verified data-ownership matrix is needed before real-person data |
| Dependency advisory remediation | Implemented; gated workflow passed | `websocket-driver@0.8.3` lockfile resolution; zero advisories reported by remediation gates |
| Supabase environment identity | Owner verification required | Project ref `kamqkdgstmftravigdhn` is pinned in config; intended environment cannot be inferred |
| Hosted Firebase/Supabase configuration | Not verified | Requires owner-authorized hosted access; no hosted changes made |
| GitHub branch protection / required reviews | Not configured here | Available connection supports inspection but not repository-admin protection changes |
| Full Git history secret scan | Not complete | Earlier review sampled current and selected historical env files, not full history |
| Hosted migration, backup, restore, monitoring | Not verified | Separate owner-authorized infrastructure work |

## Residual gates before Phase 1 acceptance

1. Obtain successful, approved exact-head GitHub checks for the final PR SHA. The latest check runs currently report `action_required`; no passing result is claimed for that SHA.
2. Define station/record ownership and implement least-privilege reads before introducing any real caller, staff, responder, or location data.
3. Confirm the Supabase project reference is an isolated development/staging project before any deployment or migration.
4. Have a repository administrator enable branch protection, required reviews, and required CI / Firestore / Edge policy / dependency checks.
5. Reconcile repository Firestore rules with the separately reported deployed deny-all rules through a reviewed deployment process.
6. Run isolated Firebase Auth/Supabase integration tests and complete a full Git history secret scan.

## Safety and deployment conditions

- Do not deploy these repository rules automatically.
- Do not merge while exact-head checks or owner-only gates remain unresolved.
- Keep live SOS, dispatch mutation, responder tracking, caller identity/location, emergency notifications, and real-person data disabled.
- Any future server-side operational write service requires isolated staging, synthetic fixtures, independent security/privacy review, and separate explicit authorization.
