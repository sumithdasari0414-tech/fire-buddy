# Department-specific Central Intake — implementation status

## Implemented on the existing development branch

- Added `functions/src/departmentIntakeAuthorization.ts`, a pure server-side policy helper for a future central-intake projection.
- Extended the existing canonical staff membership parser with an optional `capabilities` array. Legacy documents without the field normalize to an empty array.
- The supported organization-scoped grants are `citizen_sos_intake_view`, `citizen_sos_verify`, `citizen_sos_classify`, `citizen_sos_assign`, and `citizen_sos_reassign`. Each grant contains exactly `capability` and `organizationId`; the organization must match the canonical membership document/path.
- Unknown, malformed, duplicate, and cross-organization grants reject the membership document. Roles and station IDs do not imply these capabilities.
- The department-intake policy helper requires an active matching UID, an explicit `citizen_sos_intake_view` grant for the same organization, and an incident already owned by that organization while retaining null station and `routingStatus: unassigned`.
- The station-read helper denies null station IDs and any station outside the explicit membership station list.
- Unit tests cover explicit/missing grants, cross-department and unowned reports, inactive/mismatched identity, station scope, legacy defaults, malformed/unknown/duplicate/cross-organization grants, and existing roles.

## Deliberately not activated

The policy helper is not wired into a callable, queue, dashboard, or client read path. It does not grant capabilities to any person. No membership document, organization, station, incident, role, or policy record was created.

The canonical membership schema now supports capability grants, but repository inspection found no approved trusted staff-administration or capability-granting service. No public callable, staff self-service path, default admin grant, or grant mutation method has been added. No approved jurisdiction boundary registry, department-resolution authority, exception process, or staff provisioning workflow has been configured.

## Remaining implementation gates

1. Department owners approve the authority and accountable role allowed to grant/revoke each capability, including audit and separation-of-duties requirements.
2. Department owners approve a trusted jurisdiction/ownership source and the ambiguous/out-of-jurisdiction handling policy.
3. Establish an approved trusted capability provisioning and revocation process before assigning any real grants.
4. Implement a bounded, paginated server-side queue projection with access audit records and minimal incident DTOs.
5. Implement audited verify/classify commands for the explicit central-intake capabilities.
6. Implement supervisor-only assignment with same-department station validation, expected version, idempotency/conflict protection, and assignment history.
7. Add emulator integration tests that exercise the capability-bearing canonical membership and department-intake authorization together through the actual repository/callable boundary. Current emulator coverage tests canonical staff identity/membership and existing protected operational projections, plus Firestore rules and incident intake; it does **not** yet exercise the new department-intake capability policy end-to-end.
8. Re-run all CI workflows on the final exact PR head.

## Deployment and operational boundary

- Browser Firestore rules remain fail-closed.
- Citizen SOS reports remain `organizationId: null`, `stationId: null`, and `routingStatus: unassigned` at intake.
- No unassigned report is exposed to any department or station.
- No automatic nearest-station or GPS-based ownership assignment is introduced.
- No production Firebase/Supabase configuration, data, rules, Auth membership, or functions were changed.
- No live dispatch, responder notification, or external emergency provider is contacted.
- Department-specific Central Intake remains an approved architectural direction only; no department queue or operational policy is activated.
- The PR remains draft and unmerged; production deployment is not authorized.
