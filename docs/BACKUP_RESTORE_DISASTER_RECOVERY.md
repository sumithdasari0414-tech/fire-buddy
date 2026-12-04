# Backup, restore and disaster-recovery readiness

**Status: procedure prepared; no hosted backup, restore or disaster-recovery drill has been performed.**

This runbook applies only to a synthetic-data staging environment until the project owner approves a separate operational scope. Never use real caller, incident, location, staff or responder data in development or demo recovery drills.

**Important:** GitHub CI, migration replay against disposable PostgreSQL, emulator tests and downloadable CI artifacts are not database backups. They cannot restore Firebase or Supabase application data and must not be reported as a completed backup/restore test.

## Recovery objectives

The owner must set and approve service-specific recovery objectives before staging acceptance. Suggested initial targets for a non-operational prototype are planning values only, not measured guarantees:

| Measure | Planning target | Evidence required |
|---|---:|---|
| Recovery point objective (RPO) | 24 hours | Backup schedule and timestamped restore-point inventory |
| Recovery time objective (RTO) | 8 hours | Timed restore drill with start/end evidence |
| Configuration recovery | Same release day | Versioned migrations, rules, function configuration and deployment manifest |

Do not publish these as achieved service levels until a drill demonstrates them.

## Data and configuration inventory

- Firebase Firestore: synthetic application records, indexes and security rules.
- Firebase Authentication: synthetic test accounts and role claims; never export passwords or private credentials.
- Supabase database: schema, migration history, RLS policies, grants and publication settings.
- Supabase Edge Functions: source revision, configuration and secret names only.
- Static application: exact source commit, lockfile, build artifact and hosting configuration.
- Provider configuration: quotas, allowed origins, key restrictions and secret references; never store secret values in backup archives.

## Required backup controls

1. Confirm the owner-controlled staging project and data classification.
2. Enable provider-supported automated backups or point-in-time recovery where available and appropriate.
3. Record retention, encryption, region, access principals and deletion policy.
4. Restrict backup access to named owners; require MFA and least privilege.
5. Keep an immutable or separately protected copy of deployment metadata and migration history.
6. Verify that backup jobs are succeeding; a configured schedule alone is not evidence.
7. Record backup timestamps and integrity checks without exposing sensitive data.

## Restore drill

Perform only in a disposable staging project with synthetic fixtures.

1. Record the exact application commit and schema/migration version.
2. Create a known synthetic fixture set and record non-sensitive fixture identifiers.
3. Take or identify a provider-supported restore point.
4. Restore into an isolated disposable target, never over production.
5. Verify record counts, key relationships, indexes, security rules, RLS, grants and publication settings.
6. Run authentication-denial and least-privilege checks after restore.
7. Run the synthetic integration and browser smoke suites.
8. Record elapsed recovery time, data loss window, discrepancies and corrective actions.
9. Destroy the disposable target using the provider's approved process after evidence review.

## Disaster-recovery acceptance record

The project owner must attach:
- staging project identifiers (non-secret);
- restore-point timestamp and backup mechanism;
- restore start/end timestamps and measured RPO/RTO;
- validation results for rules, grants and synthetic application flows;
- unresolved exceptions and remediation owner;
- reviewer and approval date.

| Field | Evidence |
|---|---|
| Staging project(s) | Pending owner entry |
| Backup mechanism / retention | Pending owner entry |
| Restore point timestamp | Not performed |
| Restore start / end | Not performed |
| Measured RPO / RTO | Not measured |
| Rules / grants validation | Pending hosted drill |
| Synthetic flow validation | Pending hosted drill |
| Reviewer / approval date | Pending owner sign-off |

## Stop conditions

Stop the drill if it targets a production project, includes real personal/emergency data, requires sharing a secret in chat/logs, or risks overwriting the only available data copy. No production recovery operation is authorized by this document.


## Synthetic staging restore drill — execution worksheet

**Do not run against production. Do not use real incidents, people, locations or responder data.** The project owner must provision and verify the isolated staging and disposable restore targets before this exercise.

### Preconditions
- Confirm Firebase project ID and Supabase project reference independently in their provider consoles.
- Confirm the restore target is a separate disposable project and contains no production credentials.
- Use only synthetic fixtures with clearly fake identities and locations.
- Record the source environment identifier, target environment identifier, build SHA, migration version, Firestore rules revision and Edge Function versions.
- Confirm the backup contains no real personal data. If that cannot be established, stop.

### Drill sequence
1. Record the approved backup point and its timestamp.
2. Create a synthetic-only test record set with a known record count and deterministic checksum manifest.
3. Trigger the provider-supported backup/export process using owner-controlled access.
4. Restore the backup into the disposable target, never over the source.
5. Apply the documented schema/migration and rules revisions to the restored target.
6. Verify record counts, checksums, indexes, access rules, RLS/grants, Realtime publication and service identities.
7. Run negative authorization tests against the restored target: anonymous, unverified, wrong-role and cross-user requests must fail.
8. Verify that deleted synthetic records follow the approved retention/deletion policy and are not unexpectedly reintroduced.
9. Record elapsed backup and restore durations, data-loss window and observed recovery point.
10. Destroy the disposable target and its credentials using the provider's approved process; record completion.

### Acceptance record

| Measure | Required evidence |
|---|---|
| Recovery Point Objective (RPO) | Measured timestamp gap between last accepted synthetic write and restored state |
| Recovery Time Objective (RTO) | Measured elapsed time from declared drill start to verified restored service |
| Integrity | Matching record counts and checksums |
| Authorization | Negative access tests pass after restore |
| Configuration | Rules, grants, RLS and function versions recorded |
| Cleanup | Disposable target and temporary credentials removed |
| Reviewer | Named owner and independent reviewer approval |

Do not invent RPO/RTO values in advance. The service owner must approve targets before the drill and compare the measured results afterward. This worksheet is not evidence that a drill has already happened.
