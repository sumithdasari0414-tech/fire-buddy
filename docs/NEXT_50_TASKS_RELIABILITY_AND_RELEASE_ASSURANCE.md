# Next 50 tasks — reliability, reconciliation and release assurance

**Parent:** PR #24 (backup and monitoring runbooks)  
**Branch:** `chatgpt/reliability-reconciliation-assurance`  
**Scope:** Repository-level reliability tests and staging-readiness controls. This register does not authorize production configuration, live data access, emergency operations, or provider-side changes.

## Status rules

- **Authored — exact-head CI rerun pending:** source/test changes exist, but exact-head CI has not yet passed.
- **Design complete:** acceptance criteria are documented; no live configuration or exercise is implied.
- **Owner action required:** requires authorized staging project access, owner approval, or a named external reviewer.
- **Not started:** no implementation/evidence is available.

## Batch A — reliability policy test coverage (01–10)

| ID | Task | Status | Evidence |
|---|---|---|---|
| 01 | Verify retryable timeout classification | Verified — exact-head CI passed | `src/lib/reliabilityArchitecture.test.ts` |
| 02 | Verify dependency-unavailable retry classification | Verified — exact-head CI passed | `reliabilityArchitecture.test.ts` |
| 03 | Verify validation/authentication/authorization/conflict/internal failures are not retried | Verified — exact-head CI passed | `reliabilityArchitecture.test.ts` |
| 04 | Verify exponential retry delay boundaries | Verified — exact-head CI passed | `reliabilityArchitecture.test.ts` |
| 05 | Verify maximum retry-delay cap | Verified — exact-head CI passed | `reliabilityArchitecture.test.ts` |
| 06 | Verify invalid retry parameters fail closed | Verified — exact-head CI passed | `reliabilityArchitecture.test.ts` |
| 07 | Verify stale, future and malformed observations are rejected | Verified — exact-head CI passed | `reliabilityArchitecture.test.ts` |
| 08 | Verify receive-time ordering and provenance rules | Verified — exact-head CI passed | `reliabilityArchitecture.test.ts` |
| 09 | Verify adapter timeout abort signal and error mapping | Verified — exact-head CI passed | `reliabilityArchitecture.test.ts` |
| 10 | Verify invalid timeout values and adapter error propagation | Verified — exact-head CI passed | `reliabilityArchitecture.test.ts` |

## Batch B — reconciliation and transactional integrity (11–20)

| ID | Task | Status | Acceptance evidence |
|---|---|---|---|
| 11 | Define canonical source-of-truth matrix for incident, candidate, review and audit records | Design complete | Architecture and duplicate-review contracts |
| 12 | Define dispatch idempotency replay identity (actor and request fingerprint) | Verified — exact-head CI passed | `transactionalOperationalCommands.ts`; replay rejects actor/request mismatch |
| 13 | Verify failed event append rolls back staged incident/audit writes | Verified — exact-head CI passed | `transactionalOperationalCommands.test.ts`; collision injection checks unchanged state |
| 14 | Verify stale-version conflicts preserve original state | Verified — exact-head CI passed | `transactionalOperationalCommands.test.ts`; no event/audit append |
| 15 | Verify failed audit append rolls back related mutation | Verified — exact-head CI passed | `transactionalOperationalCommands.test.ts`; incident and event writes roll back |
| 16 | Verify missing or ambiguous staff membership denies access | Verified — exact-head CI passed | Authorization transaction test |
| 17 | Verify cross-organization and cross-station access denial | Verified — exact-head CI passed | Emulator integration tests |
| 18 | Verify assignment target membership and station constraints | Authored — exact-head CI rerun pending | Emulator negative tests |
| 19 | Define reconciliation record schema and provenance requirements | Design complete | Recovery architecture decision record required |
| 20 | Define bounded retry, dead-letter and manual-review behavior | Design complete | Retry ceilings, idempotency and operator ownership must be specified before worker implementation |

## Batch C — staging configuration templates and controls (21–30)

| ID | Task | Status | Acceptance evidence |
|---|---|---|---|
| 21 | Identify approved staging Firebase project | Owner action required | Owner-confirmed project ID and environment |
| 22 | Inventory deployed Functions and runtime versions | Owner action required | Provider console/deployment evidence |
| 23 | Inventory deployed Firestore rules and indexes | Owner action required | Exact deployed revision evidence |
| 24 | Approve backup mechanism and data scope | Owner action required | Written owner/data-owner approval |
| 25 | Approve retention, encryption and backup access policy | Owner action required | Provider configuration and policy review |
| 26 | Configure staging backup schedule | Owner action required | Provider-side schedule evidence |
| 27 | Configure staging log-based metrics | Owner action required | Cloud Logging resource evidence |
| 28 | Configure staging alert policies and thresholds | Owner action required | Approved policy definitions |
| 29 | Configure non-emergency test notification channel | Owner action required | Test destination and owner approval |
| 30 | Verify monitoring payload redaction and recipient access | Owner action required | Synthetic alert test and independent review |

## Batch D — restore, resilience and failure exercises (31–40)

| ID | Task | Status | Acceptance evidence |
|---|---|---|---|
| 31 | Provision isolated staging restore target | Owner action required | Project identity and isolation review |
| 32 | Create approved synthetic restore dataset | Owner action required | Data owner approval |
| 33 | Capture a baseline backup/export | Owner action required | Timestamp, scope and integrity metadata |
| 34 | Restore data into isolated staging | Owner action required | Change record and provider restore evidence |
| 35 | Reapply rules, indexes and schema artifacts | Owner action required | Exact revision and deployment evidence |
| 36 | Verify collection counts and representative record integrity | Owner action required | Expected/actual comparison |
| 37 | Exercise wrong-tenant, wrong-station and unauthorized-role denials | Owner action required | Staging negative authorization results |
| 38 | Exercise dependency outage and recovery | Owner action required | Controlled staging fault-test report |
| 39 | Measure RPO/RTO and complete independent restore review | Owner action required | Timed restore evidence and reviewer sign-off |
| 40 | Exercise alert delivery, acknowledgement, deduplication and resolution | Owner action required | Timestamped test evidence |

## Batch E — release, privacy and operational acceptance (41–50)

| ID | Task | Status | Acceptance evidence |
|---|---|---|---|
| 41 | Verify source logger allowlist against emitted records | Verified — repository tests passed | Unit/integration redaction tests |
| 42 | Verify audit-event completeness without sensitive payloads | Verified — repository tests passed | Independent audit sample review |
| 43 | Verify stale/missing/out-of-order telemetry remains unknown | Verified — repository tests passed | Unit and emulator negative tests |
| 44 | Verify no test environment can reach emergency side effects | Owner action required | Endpoint/configuration isolation evidence |
| 45 | Complete accessibility review for new/changed operational panels | Owner action required | Keyboard/screen-reader results |
| 46 | Complete supported-browser and real-device QA | Owner action required | Named device/browser test report |
| 47 | Complete privacy and data-retention review | Owner action required | Written reviewer findings |
| 48 | Complete independent security review | Owner action required | Written findings and closure evidence |
| 49 | Obtain qualified fire-safety review of any risk-assessment claims | Owner action required | Written domain review; no model validation inferred |
| 50 | Issue a release-gate decision with all unresolved blockers | Owner action required | Signed decision; no automatic production approval |

## Current verification snapshot

- PR #22 exact head `eca48964b425fe7511fafa9e278d2718f2906247`: 5/5 workflow runs succeeded; CI 8/8 jobs.
- PR #23 exact head `57e2b6e855bb1f7d1945e7ca1bb0277ef1d5c6a6`: 5/5 workflow runs succeeded; CI 8/8 jobs.
- PR #24 exact head `cd9a902c9cfd64cc3a400f42a38fab363841ebf4`: 4/4 reported workflow runs succeeded; CI 8/8 jobs, browser smoke, dependency audit and full-history secret scan. No separate Firestore rules emulator workflow was reported for this PR.
- Reliability tests (01–10), dispatch idempotency replay hardening (12), event-append rollback (13), stale-version preservation (14), and audit-append rollback (15) are authored on this branch. The current branch head requires a fresh exact-head CI run before any of these are marked verified.
- No staging backup schedule, export, restore, RPO/RTO exercise, Cloud Logging dashboard, alert policy, notification channel, or hosted probe is configured or verified by these repository checks.

## Non-operational boundary

FireBuddy remains a non-operational demo. No production deployment, feature-flag activation, live fire-risk prediction, SOS, dispatch, responder mobilization, evacuation, or emergency notification is enabled or authorized by this work. Owner-controlled tasks remain blocked until the authorized owner completes and records them. A green CI run does not prove a provider-side control or restore exercise.


## Repository verification update — 2026-12-27

- Reliability policy tests 01–10 are present in `src/lib/reliabilityArchitecture.test.ts` and passed on the current branch's exact-head CI.
- Transactional replay and rollback tests 12–15 passed on PR #44 exact head `85bc52a5ea8747bd73d4e792387f3d021189b555`.
- Missing/ambiguous membership denial (16) and cross-organization/station denial (17) are covered by `firebaseStaffMembershipResolver.test.ts` and `firebaseOperationalAuthorization.test.ts`; current branch CI passed.
- Assignment target membership/station constraints (18) now have synthetic tests in `functions/test/transactionalOperationalCommands.test.cjs`; exact-head CI is pending.
- Tasks 21–50 remain owner action, staging execution, independent review or not-started recovery/monitoring work. Source-control tests cannot create provider backups, configure hosted alerting, or measure RPO/RTO.
