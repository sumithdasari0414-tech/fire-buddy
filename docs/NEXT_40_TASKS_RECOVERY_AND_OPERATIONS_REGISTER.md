# Next 40 tasks — recovery and operational assurance

**Parent:** PR #23 observability foundation  
**Execution branch:** `chatgpt/backup-disaster-recovery-readiness`  
**Scope:** Safe staging-readiness work. This register does not authorize production changes, live emergency operations, or access to personal/incident data.

## Status legend

- **Design complete:** the acceptance requirements or procedure are documented in the linked runbook; no cloud configuration or real-world exercise is implied.
- **Owner action required:** needs project-owner access, explicit approval, or a controlled staging resource.
- **Not started:** no implementation or verification evidence exists yet.

## Batch A — recovery requirements and controls (tasks 01–08)

| ID | Task | Status | Evidence / acceptance |
|---|---|---|---|
| 01 | Define staging-only recovery boundary | Design complete | Runbook §1 |
| 02 | Define stop conditions and no-go rules | Design complete | Runbook §7 |
| 03 | Define RPO/RTO measurement fields | Design complete | Runbook §2; targets remain TBD |
| 04 | Define asset/dependency inventory fields | Design complete | Runbook §3 |
| 05 | Define restore pre-flight checklist | Design complete | Runbook §4 |
| 06 | Define controlled restore sequence | Design complete | Runbook §5 |
| 07 | Define integrity and security acceptance criteria | Design complete | Runbook §6 |
| 08 | Define evidence record and reviewer sign-off | Design complete | Runbook §8 |

## Batch B — owner-controlled backup foundation (tasks 09–16)

| ID | Task | Status | Evidence / acceptance |
|---|---|---|---|
| 09 | Identify the approved staging Firebase project | Owner action required | Project ID and owner approval recorded |
| 10 | Inventory Firestore collections and data classes | Owner action required | Reviewed inventory; no personal data copied into this register |
| 11 | Confirm provider-supported Firestore backup/export mechanism | Owner action required | Selected mechanism and limitations documented |
| 12 | Approve backup retention and deletion schedule | Owner action required | Signed retention decision |
| 13 | Confirm backup encryption and access boundary | Owner action required | Provider configuration evidence |
| 14 | Inventory Firestore rules and composite indexes | Owner action required | Exact deployed revision compared with source |
| 15 | Inventory Authentication recovery requirements | Owner action required | Approved identity recovery procedure; no credential export |
| 16 | Inventory Functions, runtime and configuration dependencies | Owner action required | Versioned deployment inventory; secret values excluded |

## Batch C — isolated restore implementation and exercise (tasks 17–24)

| ID | Task | Status | Evidence / acceptance |
|---|---|---|---|
| 17 | Provision an isolated staging restore destination | Owner action required | Destination ID and isolation review |
| 18 | Approve a synthetic restore dataset | Owner action required | Data owner confirms scope/classification |
| 19 | Capture a baseline backup/export | Owner action required | Timestamp, scope and integrity metadata |
| 20 | Restore approved data to isolated staging | Owner action required | Change record and provider execution evidence |
| 21 | Reapply reviewed rules, indexes and schema | Owner action required | Exact revisions and deployment logs |
| 22 | Verify record counts and representative integrity | Owner action required | Expected/actual evidence |
| 23 | Verify tenant/station/role negative authorization cases | Owner action required | Emulator and staging test evidence |
| 24 | Measure RPO/RTO and obtain independent restore review | Owner action required | Timed exercise, reviewer sign-off and deviations |

## Batch D — hosted monitoring and alerting (tasks 25–32)

| ID | Task | Status | Evidence / acceptance |
|---|---|---|---|
| 25 | Define monitoring data minimization and retention requirements | Design complete | Monitoring runbook §§2, 7; approval and deployed retention remain pending |
| 26 | Inventory deployed Functions and critical dependencies | Owner action required | Owner-verified service inventory |
| 27 | Define service-level health indicators and probe semantics | Design complete | Monitoring runbook §§2–4; no hosted probe or SLO configured |
| 28 | Configure staging log-based metrics | Owner action required | Cloud Logging configuration evidence |
| 29 | Configure staging alert policies and thresholds | Owner action required | Reviewed policy definitions |
| 30 | Configure authorized notification channel and escalation owner | Owner action required | Test destination and owner approval |
| 31 | Exercise alert delivery and acknowledgement | Owner action required | Timestamped test and acknowledgement evidence |
| 32 | Define alert-payload privacy acceptance criteria | Design complete | Monitoring runbook §§2, 6; runtime redaction test and reviewer sign-off remain pending |

## Batch E — reconciliation, resilience and release evidence (tasks 33–40)

| ID | Task | Status | Evidence / acceptance |
|---|---|---|---|
| 33 | Define provider/data reconciliation inventory | Design complete | Source-of-truth and provenance matrix |
| 34 | Define bounded retry and dead-letter handling requirements | Design complete | Retry ceilings, idempotency and operator workflow |
| 35 | Test stale, missing and out-of-order data handling | Verified — repository tests passed | Automated negative tests |
| 36 | Test partial dependency outage and recovery behavior | Owner action required | Controlled staging fault exercise |
| 37 | Verify audit-event completeness and privacy minimization | Verified — repository tests passed | Representative audit review |
| 38 | Complete accessibility and supported-device QA plan | Design complete | Named devices/browsers and acceptance record |
| 39 | Obtain independent security/privacy and qualified fire-safety review | Owner action required | Written findings and closure evidence |
| 40 | Produce release-gate decision with unresolved blockers | Owner action required | Signed decision; no automatic production approval |

## Current verified state

- PR #22 and PR #23 exact heads have successful GitHub Actions workflow runs, including CI, Firestore emulator, browser smoke, dependency audit and full Git-history secret scan.
- PR #22 CI contains 8 successful jobs; PR #23 CI contains 8 successful jobs.
- Those checks do **not** establish that a hosted backup exists, that a restore works, or that monitoring/alert delivery is configured.
- The recovery and monitoring runbooks are design artifacts only. Tasks 01–08, 25, 27 and 32 have documented acceptance criteria; this is not provider-side execution. No backup schedule, export, restore, RPO/RTO measurement, Cloud Logging dashboard, alert policy or notification channel has been configured or verified here.
- No production deployment, feature-flag activation, emergency notification, SOS, dispatch, responder mobilization or fire-safety operational approval has occurred.

## Exit rule

A task moves to complete only when its listed evidence is attached to the relevant change record or test run and reviewed. Owner-controlled tasks remain blocked until the authorized owner performs and records them. A green CI run cannot substitute for a provider-side backup/restore or alert-delivery exercise.


## Repository evidence update — 2026-12-27

- Task 33 is DESIGN COMPLETE: see `docs/PROVIDER_DATA_RECONCILIATION_MATRIX.md` for source-of-truth, provenance, freshness, failure-state and no-automatic-authority rules.
- Task 34 is DESIGN COMPLETE: bounded retry, idempotency, dead-letter and manual-review requirements are defined in the reliability register and architecture docs; no worker or external sender is enabled.
- Task 35 is VERIFIED at repository-test scope: stale, missing, malformed, future-dated and out-of-order observation checks exist in the reliability and provider-resilience test suites.
- Task 37 is VERIFIED at repository-test scope: server audit event construction, privacy-minimized structured logging and transactional audit rollback tests are present.
- Task 38 is DESIGN COMPLETE: see `docs/ACCESSIBILITY_AND_DEVICE_QA_PLAN.md`. This does not replace independent assistive-technology or real-device testing.
- Tasks 14–16, 19–24, 26, 28–29, 31, 36 and 40 are OWNER ACTION REQUIRED because their acceptance requires deployed-project inventory, staging restore, provider configuration, timed exercises or signed release decisions. Repository-only work cannot supply those artifacts.
