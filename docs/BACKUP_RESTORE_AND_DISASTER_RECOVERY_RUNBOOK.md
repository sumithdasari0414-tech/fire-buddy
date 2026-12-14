# FireBuddy backup, restore and disaster-recovery runbook

**Status:** Controlled staging design and execution checklist only. No backup schedule, export, retention policy, restore, or disaster-recovery exercise has been configured or verified by this document.

## 1. Safety and operating boundary

FireBuddy remains a non-operational demonstration. This runbook is for isolated, owner-authorized staging only. It does not authorize production access, production data export, emergency-response operation, or changes to live Firebase/GCP resources.

Before any execution:
- Obtain written project-owner approval naming the project, environment, operator, change window, data scope, destination, and rollback owner.
- Use a dedicated staging project and synthetic or explicitly approved test data. Never copy real incident narratives, contact details, precise personal locations, or resident data into a test restore.
- Confirm the destination is isolated, access-controlled, encrypted, and not connected to dispatch, SOS, responder tracking, emergency notifications, or public-facing traffic.
- Do not share service-account JSON, private keys, access tokens, or database credentials in chat, issues, commits, or logs.
- Stop if project identity, source environment, destination environment, data classification, or authorization is uncertain.

## 2. Recovery objectives

The owner and service stakeholders must approve objectives before configuration. The values below are deliberately blank; they must not be inferred from platform defaults.

| Workload / data class | Owner-approved RPO | Owner-approved RTO | Backup mechanism | Retention | Restore evidence |
|---|---:|---:|---|---|---|
| Firestore application records | TBD | TBD | TBD | TBD | Not verified |
| Firebase Authentication identities | TBD | TBD | TBD | TBD | Not verified |
| Cloud Functions source/configuration | TBD | TBD | Source control + deployment record | TBD | Not verified |
| Firestore indexes and rules | TBD | TBD | Source control + deployment record | TBD | Not verified |
| Supabase schema and approved data | TBD | TBD | TBD | TBD | Not verified |
| Secret/configuration inventory | TBD | TBD | Secret-manager metadata only; never export secret values | TBD | Not verified |
| Logs and audit evidence | TBD | TBD | Platform retention/export policy | TBD | Not verified |

RPO is the maximum acceptable data-loss interval. RTO is the maximum acceptable time to restore an agreed service level. Neither is established until the owner approves measurable targets and a timed exercise demonstrates them.

## 3. Asset and dependency inventory

For each environment, record:
- Project ID and environment classification (staging only for this runbook).
- Data stores, collections/tables, regions, indexes, security rules, retention settings and data owners.
- Identity provider and authentication configuration, without recording credentials.
- Functions, runtime versions, deployment regions, environment-variable names and secret references (not values).
- Supabase project reference, migration version, RLS/grant posture and Edge Function inventory, if applicable.
- External dependencies, DNS/domain ownership, monitoring destinations and escalation owner.
- Data classification, lawful purpose, minimization rules and deletion/retention obligations.

Do not infer that a source-controlled configuration is deployed. Record the deployed revision separately and compare it with the intended revision.

## 4. Pre-flight checklist

A restore operator must verify all items before starting:
1. Change approval and named owner are recorded.
2. Source and destination project IDs are independently confirmed.
3. Destination is isolated staging, not production.
4. Backup timestamp, scope, integrity metadata and retention eligibility are recorded.
5. The backup is from an approved source and its data classification is known.
6. Restore permissions are least-privilege and time-bounded.
7. Destination access controls and network boundaries are confirmed.
8. Rules, indexes, functions and schema versions are captured separately from data.
9. External integrations and outbound notifications are disabled in the destination.
10. A rollback/cleanup plan and stop authority are named.

Any failed or unknown item is a no-go.

## 5. Controlled restore procedure

1. Open a change record with operator, approver, source, destination, scope, start time and planned stop time.
2. Verify the destination project ID in the provider console and in the command context; use a second-person check.
3. Confirm no production credentials, endpoints, notification channels or dispatch integrations are available to the restore environment.
4. Restore only the approved synthetic/test dataset into the isolated destination using the provider-supported procedure selected by the project owner.
5. Restore rules, indexes, schema and functions as separately reviewed deployment artifacts; do not assume a data export contains these controls.
6. Keep application traffic disabled while validation runs.
7. Run data-integrity checks: expected collection/table counts, representative record checks, referential consistency, version/order invariants, timestamp bounds and duplicate detection.
8. Run authorization-negative checks for unauthenticated, wrong-tenant, wrong-station and unauthorized-role access.
9. Run application build, typecheck, unit, emulator/integration and browser smoke checks against the isolated restore.
10. Verify that outbound side effects remain disabled: no SOS, dispatch, responder mobilization, external provider submission or emergency notification.
11. Record actual elapsed time and the oldest recoverable point; compare against owner-approved RTO/RPO.
12. Obtain reviewer sign-off, then either retain the isolated environment for further testing or securely remove it under the approved cleanup plan.

Do not test a restore by overwriting production or by using production credentials in staging.

## 6. Acceptance criteria

A restore drill passes only when all are true:
- The source backup is traceable to a recorded timestamp and approved scope.
- The destination identity and isolation are independently confirmed.
- Data integrity checks pass with recorded expected/actual values.
- Security rules, indexes, schema and function revisions match the approved recovery package.
- Negative authorization tests demonstrate tenant/station isolation and fail-closed behavior.
- The application passes the required exact-commit automated checks.
- No external side effects or operational emergency functions are reachable.
- Measured RPO/RTO meet approved targets.
- A reviewer who did not execute the restore signs the evidence record.
- Cleanup or retention of the restored environment is documented.

A green build alone is not a restore drill. A successful export alone is not proof of recoverability.

## 7. Failure and stop conditions

Stop immediately on wrong project identity, unexpected production connectivity, unapproved personal data, missing backup metadata, checksum/integrity mismatch, access-control regression, unexpected outbound traffic, or inability to identify the operator/approver.

Preserve non-sensitive diagnostic evidence, disable the isolated test environment if safe and authorized, notify the named owner, and do not retry against a different project until the incident is reviewed.

## 8. Evidence record template

| Field | Value |
|---|---|
| Change / exercise ID | TBD |
| Environment / source project | TBD |
| Destination project | TBD |
| Approver / operator / independent reviewer | TBD |
| Backup identifier and timestamp | TBD |
| Approved data scope and classification | TBD |
| Restore start / finish (UTC) | TBD |
| Measured RPO / RTO | TBD |
| Integrity checks and expected/actual results | TBD |
| Authorization-negative test results | TBD |
| Exact source commit / deployed revisions | TBD |
| External side-effect isolation evidence | TBD |
| Deviations / failures / remediation | TBD |
| Final outcome and reviewer sign-off | Not executed |

## 9. Current FireBuddy status

As of this document:
- Backup schedule and retention are not verified.
- No backup export or restore exercise has been executed through this workflow.
- No measured RPO/RTO exists.
- Hosted monitoring and alert routing are not configured or verified.
- FireBuddy is not approved for real emergency use.

This runbook is a staging design artifact, not evidence that recovery controls exist.
