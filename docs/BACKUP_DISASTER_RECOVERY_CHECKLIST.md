# FireBuddy backup and disaster-recovery verification checklist

**Status: PLAN ONLY — no backup configuration or restore has been verified.**
**Production project:** `fire-buddy-f33c5`. Do not use it as a staging target or perform restore tests against it.

## Required owner decisions
- Name the accountable Firebase project owner and backup operator.
- Approve recovery point objective (RPO) and recovery time objective (RTO).
- Approve backup frequency, retention, encryption and geographic/storage boundaries.
- Define access separation for backup creation, restore execution and audit review.
- Confirm whether Supabase is in scope and identify its authorized project owner.
- Approve incident/legal hold and secure deletion procedures.

## Pre-flight evidence
- [ ] Inventory Firestore collections, indexes, Storage buckets and deployed Functions.
- [ ] Inventory Supabase schemas, Edge Functions, Storage buckets and Auth dependencies after access is restored.
- [ ] Record project IDs, regions, billing owners and service dependencies without storing secrets in this document.
- [ ] Confirm backup export identity has least privilege and MFA-protected owner access.
- [ ] Confirm encryption at rest and in transit, key ownership and rotation process.
- [ ] Confirm backup retention and deletion behavior, including copies and exports.
- [ ] Confirm backup completion alerts and failure escalation.

## Isolated restore drill
- [ ] Create a separate staging Firebase project with synthetic data only.
- [ ] Confirm staging project rules, IAM and App Check configuration independently.
- [ ] Restore a selected backup into staging only.
- [ ] Verify collection counts, indexes, critical document invariants and referential consistency.
- [ ] Verify unassigned citizen reports remain `organizationId: null`, `stationId: null`, `routingStatus: unassigned`.
- [ ] Verify no responder, vehicle or dispatch notification side effects occur during restore.
- [ ] Run authorization emulator and staging negative tests.
- [ ] Record elapsed restore time and compare against approved RTO.
- [ ] Record data loss window and compare against approved RPO.
- [ ] Have an independent witness review the evidence.
- [ ] Delete temporary restore data according to the approved retention policy.

## Evidence pack
Record:
- backup job ID and timestamp;
- source project ID and target staging project ID;
- backup object identifier and checksum;
- restore job ID and timestamps;
- collection/index validation output;
- security and authorization test results;
- RPO/RTO measurements;
- operator and independent witness sign-off;
- exceptions, corrective actions and retest date.

## Stop conditions
Stop and escalate if:
- the source/target project identity is ambiguous;
- the target is production or contains live user/responder data;
- backup integrity or checksum fails;
- any access rule is broader than approved;
- restore triggers external notifications or operational actions;
- no independent witness is available.

**Release rule:** DR is not verified by the existence of a backup or a written checklist. Only a successful isolated restore with recorded evidence and independent review can close this task.
