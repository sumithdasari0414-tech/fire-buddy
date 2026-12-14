# ADR: Department-specific Central Emergency Intake Authority

- Status: Approved as the target authorization model; implementation remains pending.
- Scope: Citizen SOS ownership, staff queue access, incident assignment and department isolation.
- Applies to: FireBuddy development based on the trusted server-side membership model.

## Decision

Each participating fire department operates its own Central Emergency Intake team. There is no FireBuddy-wide operational queue and no implicit cross-department access.

An unassigned citizen SOS report belongs to the department-specific intake authority only after the department has been identified through an approved, trusted intake boundary. Until that boundary is configured and validated, the incident remains unassigned and is not visible to any department or station queue.

## Roles and capabilities

| Role | Permitted scope |
| --- | --- |
| Central Intake Officer | View, verify and classify incoming SOS reports belonging to their own department's central intake queue. Cannot assign or authorize dispatch unless separately granted the dispatch-supervisor capability. |
| Authorized Dispatch Supervisor | Assign incidents to stations within the supervisor's authorized department and station scope; approve or cancel dispatches through trusted backend commands. |
| Station Officer | View and manage incidents explicitly assigned to stations in their canonical membership station scope. |
| Field Response Team | View only the relevant assigned incident and update permitted response status through backend commands. |
| Ordinary citizen | Submit a report and retrieve only a narrowly scoped status for their own submission. |

## Mandatory authorization invariants

1. Every staff request authenticates the Firebase identity and resolves the canonical, active department membership on the server.
2. Department and station scope come from trusted membership and resource records, never browser-supplied organization IDs, role claims or station IDs.
3. Central intake capability is explicit and department-scoped. It is not inferred from admin, dispatcher, or an empty station list.
4. Unassigned reports are excluded from station feeds. Null organization/station values never act as wildcard access.
5. Assignment requires an authorized supervisor, an approved target station belonging to the same department, a valid target staff membership where required, a reason, and an expected resource version.
6. Every queue read, verification, classification, assignment and dispatch decision produces an audit record with the authenticated actor and department scope. Audit writes must be server-side and tamper-resistant.
7. AI output is advisory. It cannot grant queue access, assign an incident, approve a dispatch or trigger external emergency operations.
8. Citizens can access only their own permitted submission status; they cannot read operational records or other citizens' reports.
9. No cross-department access exists by default. Any future inter-department mutual-aid workflow requires a separate explicit agreement, capability, resource scope and audit trail.
10. Firestore browser rules remain fail-closed for protected operational records. All privileged reads and writes use server-side endpoints that enforce these invariants.

## Intake ownership boundary

The citizen SOS intake callable currently creates an incident with organizationId null, stationId null and routingStatus unassigned. It does not establish which participating department owns the report.

Before assigning department ownership, the product owner must approve and configure a trusted department-resolution policy, such as a validated jurisdiction boundary registry maintained by authorized administrators. GPS coordinates alone, nearest-station lookup, AI recommendations, caller-provided department identifiers and browser metadata are not sufficient authority to set ownership.

If no unique approved department can be resolved, preserve the incident as unassigned and route it to no department queue. A separate, explicitly governed exception process is required for ambiguous or out-of-jurisdiction reports.

## Prompt 8 compatibility finding

The historical Prompt 8 / PR #8 rules use global custom-claim roles (viewer, responder, dispatcher, admin) and allow broad reads of incidents, stations, vehicles and dispatches to any user with a qualifying global role. They do not enforce the department-specific and station-specific resource scope in this decision.

The newer trusted membership implementation resolves canonical membership server-side and the active development branch keeps browser access fail-closed. Therefore PR #8's rules must not be copied into or deployed with the newer architecture. Its 20 emulator checks remain useful as historical regression evidence for the tested claims-based rules only; they do not verify this department-scoped policy.

## Implementation sequence

1. Preserve the current fail-closed browser rules.
2. Extend canonical membership with explicit, department-scoped capabilities and validate the schema server-side.
3. Define and approve the trusted department/jurisdiction resolution source and ambiguous-location policy.
4. Add bounded, paginated server-side central-intake read projections filtered by the resolved department and explicit capability.
5. Add audited verify/classify and supervisor assignment commands with optimistic concurrency.
6. Add server-side, department/station-scoped feed projections for existing incidents.
7. Add emulator tests for same-department access, cross-department denial, station isolation, inactive/ambiguous membership, unassigned exclusion, assignment authorization, audit atomicity and citizen ownership.
8. Re-run all existing TypeScript, frontend, Functions, Firestore and browser workflows on the exact PR head.

## Deployment boundary

This ADR changes no production resource, deployed rule, Firebase Auth claim, membership document, incident record or dispatch configuration. No PR is merged and no emergency provider is contacted.