# Department-specific Central Intake — implementation status

## Implemented on the existing development branch

- Added `functions/src/departmentIntakeAuthorization.ts`, a pure server-side policy helper for a future central-intake projection.
- The helper requires a verified caller UID to match an active canonical membership, an explicit `central_intake:view` capability, and a report whose organization is already set to that same department.
- The helper accepts only citizen SOS reports that remain unassigned (null station and `routingStatus: unassigned`).
- Added `functions/test/departmentIntakeAuthorization.test.cjs` covering explicit capability, ordinary-staff denial, cross-department denial, null-organization denial, inactive/mismatched identity, and station scope.
- Station-read helper denies null station IDs and any station outside the explicit membership station list.

## Deliberately not activated

The policy helper is not wired into a callable, queue, dashboard, or client read path. It does not alter the existing canonical membership parser or grant capabilities to any person. No membership document, organization, station, incident, role, or policy record was created.

This is necessary because the existing membership schema currently contains UID, organization ID, role, status, and station IDs; it has no approved central-intake capability field. The current citizen SOS intake also intentionally leaves department ownership null. No approved jurisdiction boundary registry, department-resolution authority, exception process, or staff provisioning workflow has been configured.

## Remaining implementation gates

1. Department owners approve the membership capability schema and who can grant/revoke each capability.
2. Department owners approve a trusted jurisdiction/ownership source and the ambiguous/out-of-jurisdiction handling policy.
3. Extend canonical membership parsing and repository validation without weakening its unique-membership fail-closed behavior.
4. Implement a bounded, paginated server-side queue projection with access audit records and minimal incident DTOs.
5. Implement audited verify/classify commands for the explicit central-intake capability.
6. Implement supervisor-only assignment with same-department station validation, expected version, idempotency/conflict protection, and assignment history.
7. Add emulator integration tests against the actual callable/repository boundary and regression-test existing incident workflows.
8. Re-run all CI workflows on the final exact PR head.

## Deployment and operational boundary

- Browser Firestore rules remain fail-closed.
- No unassigned report is exposed to any department or station.
- No automatic nearest-station or GPS-based ownership assignment is introduced.
- No production Firebase/Supabase configuration, data, rules, Auth membership, or functions were changed.
- No live dispatch, responder notification, or external emergency provider is contacted.
- The PR remains draft and unmerged; production deployment is not authorized.
