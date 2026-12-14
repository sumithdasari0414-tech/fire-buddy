# FireBuddy — recovery and monitoring acceptance plan

**Status: design and acceptance checklist only. No hosted resources were configured, exported, restored, or deployed.**

This plan is for an isolated, owner-controlled Firebase staging project using synthetic records. It is not an authorization to operate a live emergency service. Do not put real caller, patient, responder, or incident data into development tests.

## 1. Current constraints

- Repository Firestore rules intentionally deny all browser reads and writes. This is a containment boundary, not a completed role-based authorization model.
- The Firebase project ID and currently deployed rules version must be independently confirmed by the project owner before any infrastructure procedure.
- No backup schedule, export bucket, retention policy, restore test, monitoring policy, alert route, or paid billing configuration has been verified in the hosted project.
- Do not enable paid resources, change billing, create storage buckets, or export project data without explicit owner approval.
- Keep live SOS, dispatch, responder tracking, caller intake, and emergency notifications disabled.

## 2. Backup design decisions required

Before configuring backups, the project owner and technical reviewer must record:

| Decision | Required outcome |
|---|---|
| Environment | Explicitly identify the isolated staging project; do not infer it from a repository config file |
| Recovery point objective (RPO) | Maximum acceptable data-loss window, approved by the owner |
| Recovery time objective (RTO) | Maximum acceptable restoration time, approved by the owner |
| Data scope | List Firestore collections and separately identify Firebase Authentication identities and configuration |
| Retention | Owner-approved retention period and deletion policy |
| Storage | Dedicated backup destination with least-privilege IAM and access logging |
| Cost | Estimate and explicit approval before enabling paid backup/export features |
| Encryption | Confirm encryption at rest and controlled access to export objects |
| Integrity | Define expected document counts and synthetic fixture checks |

Prefer provider-managed point-in-time recovery or scheduled backups when supported and approved for the selected environment. A managed export to a dedicated Cloud Storage destination may be used as an additional recovery copy. Keep Firestore indexes, security rules, Firebase configuration, and infrastructure definitions version-controlled separately; do not assume a data export contains these configuration artifacts.

Authentication users and provider configuration must be treated as separate recovery domains. Do not copy production identities into a development environment. Use synthetic test accounts for restore validation.

## 3. Restore rehearsal — staging only

A restore is accepted only after all steps below are evidenced:

1. Confirm the source project ID, destination project ID, backup timestamp, backup method, and operator authorization.
2. Confirm the destination is a dedicated isolated staging project, not the source or any production project.
3. Record the destination's current state and ensure it contains no data that must be preserved.
4. Restore into the isolated destination using the provider-supported procedure for the chosen backup method.
5. Reapply and verify the intended security rules and indexes from the reviewed repository version. Do not loosen the deny-all containment rules as a shortcut.
6. Verify expected collection/document counts using synthetic fixtures and compare representative records against known expected values.
7. Verify that unauthenticated and ordinary signed-in browser clients remain denied access to protected collections.
8. Verify Auth test identities independently; do not import real users or credentials.
9. Exercise application read paths in the isolated environment and confirm permission-denied states are surfaced as errors, not empty data.
10. Record elapsed restore time, observed recovery point, discrepancies, operator, reviewer, and evidence links.
11. Tear down temporary test resources only after evidence is retained and the owner approves cleanup.

**Pass criteria:** restore completes within the approved RTO; recovered data matches the expected synthetic fixture set; rules and indexes match the reviewed baseline; no unauthorized browser access is possible; no production destination was touched.

## 4. Monitoring and alert design

Monitoring must distinguish application availability from operational readiness. A green health check must never imply that emergency dispatch, responders, or communications are available.

| Signal | What to monitor | Alert condition |
|---|---|---|
| Firebase availability | Auth and Firestore request failures | Sustained elevated failures against an owner-approved threshold |
| Authorization | Permission-denied and unauthenticated rates | Unexpected change or repeated failures indicating configuration drift |
| Application errors | Frontend exceptions and failed API calls | New high-volume or recurring error class |
| Resource limits | Firestore usage, quotas, and throttling | Approaching an approved quota or sustained resource exhaustion |
| Role administration | Role-change intent, completion, and requires-review outcomes | Any partial failure or unresolved reconciliation record |
| Backup health | Last successful backup/export and retention state | Missing or overdue backup according to the approved schedule |
| Restore readiness | Last successful restore rehearsal and evidence age | Rehearsal overdue or failed |
| Security posture | Rules version, repository rules drift, dependency and secret scans | Any unexpected rules change, failed scan, or unreviewed configuration drift |

### Alert handling requirements

- Route infrastructure alerts to named project owners/operators through an approved channel. Do not assume that email or an alerting destination is configured.
- Define severity, acknowledgement expectations, escalation owner, and after-hours coverage before enabling alert delivery.
- Avoid including personal data, precise incident locations, tokens, or credentials in alert payloads.
- Keep alert delivery separate from emergency dispatch. Monitoring alerts must never contact responders or emergency services.
- Test alert routing with a synthetic event and record delivery evidence before relying on it.
- Provide a documented manual review path for role-change requests marked `requires_review`.

## 5. Operational evidence register

The following evidence must be attached before this plan can be marked accepted:

- [ ] Owner-confirmed Firebase project ID and environment classification.
- [ ] Approved RPO, RTO, retention, data scope, and cost.
- [ ] Backup configuration screenshot/export or provider audit evidence.
- [ ] IAM review for backup creation, reading, retention, and deletion.
- [ ] Successful synthetic staging backup with timestamp and object metadata.
- [ ] Successful isolated restore rehearsal with counts and integrity checks.
- [ ] Rules and index verification after restore.
- [ ] Monitoring dashboard or equivalent provider evidence.
- [ ] Synthetic alert-routing test with receipt/acknowledgement evidence.
- [ ] Incident/role-change escalation runbook and named owners.
- [ ] Independent security/privacy reviewer sign-off.
- [ ] Owner approval to close the acceptance gate.

## 6. Explicit non-claims

Until evidence is attached, FireBuddy must be described as having **no verified hosted backup, no verified restore capability, no verified monitoring/alert routing, and no operational approval**. Repository tests and documentation do not prove these hosted controls exist.
