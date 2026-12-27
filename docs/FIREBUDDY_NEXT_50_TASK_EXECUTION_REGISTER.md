# FireBuddy — next 50 engineering tasks

**Execution register:** repository-only work. This is a task tracker, not a release approval.
**Safety boundary:** do not deploy, publish rules, activate SOS/dispatch, contact emergency providers, or mutate hosted Firebase/Supabase resources from this workstream.
**Status meanings:** DONE = implemented and evidenced in the stated repository/CI scope; IN PROGRESS = code or review is underway; BLOCKED = requires owner access, a separate environment, approved policy, or independent human action; NOT STARTED = no implementation evidence yet.

## A. Existing safety foundation

1. **DONE** — Add a default-off citizen SOS intake feature gate. Acceptance: missing or non-exact flag values disable intake.
2. **DONE** — Add a default-off operational mutation gate. Acceptance: incident and dispatch command callables fail closed unless explicitly enabled.
3. **DONE** — Add feature-flag unit tests. Acceptance: absent, false, malformed and exact-true values are covered.
4. **DONE** — Keep citizen reports unassigned on creation. Acceptance: `organizationId` and `stationId` remain null and `routingStatus` remains `unassigned`.
5. **DONE** — Make SOS UI distinguish report persistence from dispatch. Acceptance: UI does not claim responders were contacted.
6. **DONE** — Provide immediate-emergency guidance in the India demo UI. Acceptance: emergency-service guidance is visible and is not represented as a FireBuddy action.
7. **DONE** — Align SOS component tests with the report-only interface. Acceptance: label and safety-copy assertions match the current component.
8. **DONE** — Apply dependency remediation to the SOS integration branch. Acceptance: lockfile and manifest changes are included in PR #41.
9. **DONE** — Pass the CI workflow on PR #41 exact head. Acceptance: GitHub reports success for the run attached to that commit.
10. **DONE** — Pass the dependency security audit on PR #41 exact head. Acceptance: production and full dependency graph audits report success.
11. **DONE** — Pass the full Git history secret scan on PR #41 exact head. Acceptance: workflow reports success; this does not revoke historical credentials.
12. **DONE** — Pass the browser smoke workflow on PR #41 exact head. Acceptance: workflow reports success.

## B. Dispatch integrity and transaction tests

13. **DONE** — Require dispatch and linked incident to have identical station scope. Acceptance: same-organization/different-station records are denied.
14. **DONE** — Reject missing or malformed dispatch station scope. Acceptance: null, absent and malformed station IDs fail closed.
15. **DONE** — Record the actor who requested dispatch approval. Acceptance: request-approval stores requester UID and timestamp in the same transaction.
16. **DONE** — Prevent an approval requester from approving their own request. Acceptance: same-UID approval is denied.
17. **DONE** — Reject approval when requester identity is missing. Acceptance: legacy pending-approval records fail closed.
18. **DONE** — Record the approving actor and timestamp. Acceptance: successful second-person approval records both fields.
19. **DONE** — Test a different authorized actor approving a pending request. Acceptance: transaction succeeds only after a distinct requester is recorded.
20. **DONE** — Test dispatch idempotent replay. Acceptance: identical retry returns the original result without another event.
21. **DONE** — Test idempotency-key content collision. Acceptance: same key with changed command content conflicts.
22. **DONE** — Test audit-write atomicity. Acceptance: failed audit creation rolls back dispatch state, event and idempotency reservation.
23. **DONE** — Run Functions build, typecheck and all tests on the new dispatch-invariant branch. Acceptance: exact-head GitHub CI reports success. Acceptance: exact-head GitHub CI success.
24. **DONE** — PR #44 adds and verifies synthetic serialized-runner tests for concurrent replay and stale-version races. Acceptance: duplicate concurrent requests cannot create conflicting approvals in the deterministic transaction contract. Hosted Firestore concurrency remains a separate release gate.
25. **DONE** — PR #44 adds and verifies synthetic organization/station isolation cases for request-approval, approve and cancel. Acceptance: tested out-of-scope combinations deny. Broader hosted transition-matrix verification remains a release gate.
26. **DONE** — PR #44 adds and verifies audit schema and duplicate-event atomicity tests in the deterministic transaction contract. Deployed append-only enforcement remains a release gate and is not claimed by synthetic tests.

## C. Dispatch policy and lifecycle

27. **BLOCKED** — Approve the canonical dispatch record creation policy. Required decision: which trusted actor/capability may create a draft, and from which verified incident states.
28. **BLOCKED** — Approve dispatch capability names and grant authority. No capability-granting service exists; legacy roles must not imply new dispatch authority.
29. **BLOCKED** — Approve the dispatch supervisor authority model. The current generic dispatcher/admin role model is not sufficient evidence of a production supervisor delegation policy.
30. **BLOCKED** — Finalize two-person approval separation. Current code prevents the requester from approving; the accountable dispatch policy owner must decide whether the dispatch creator must also be distinct from requester and approver before this policy can be finalized.
31. **BLOCKED** — Approve requester identity semantics. The owner must define whether the requester is the dispatch creator, an intake officer, or an authorized dispatcher acting for a station.
32. **BLOCKED** — Implement a canonical dispatch creation transaction after policy approval. Acceptance: incident, station, organization and provenance are read server-side and validated atomically.
33. **BLOCKED** — Implement an explicit dispatch rejection transition after policy approval. Acceptance: role, reason, expected versions and audit event are enforced.
34. **BLOCKED** — Implement responder completion/closure semantics after policy approval. Acceptance: field-team evidence and supervisor closure rules are defined and tested.
35. **BLOCKED** — Implement vehicle assignment only after vehicle ownership and availability policy approval. Acceptance: one active assignment, station match and atomic audit.
36. **DONE** — Add a durable Firebase Admin provider-outbox repository and bounded state machine. Acceptance: idempotency/replay and content-collision handling, transaction-backed leases, lease-owner checks, bounded retry/backoff, terminal dead-letter state and malformed persisted-record rejection are covered by unit tests. No provider sender or worker is enabled; external actions remain disabled.
37. **BLOCKED** — Approve external dispatch-provider integration and operational authority. No provider calls are enabled or implied by this repository work.

## D. Staff authorization and ownership

38. **DONE** — Preserve canonical server-resolved staff membership and fail-closed ambiguous membership behavior.
39. **DONE** — Preserve explicit department capability parsing; legacy membership receives no new capability by default.
40. **BLOCKED** — Approve capability grant/revoke authority, dual control, expiry and audit requirements.
41. **BLOCKED** — Approve trusted jurisdiction/department resolution for citizen SOS. GPS proximity and AI recommendations cannot assign ownership.
42. **BLOCKED** — Implement capability administration after owner policy approval. Acceptance: grant, revoke, expiry and review are audited and server-authorized.
43. **DONE** — Add cross-department and station-isolation integration matrix. Acceptance: positive and negative tests cover every staff role/capability/resource scope.

## E. Firebase, Supabase and environment verification

44. **DONE** — Keep repository Firestore browser rules fail-closed in the reviewed safety branch; historical emulator evidence is not a hosted deployment claim.
45. **BLOCKED** — Verify deployed Firestore rules in the actual Firebase project. The only supplied project is production and must not be used for staging experiments.
46. **BLOCKED** — Create a separate Firebase staging project under owner control. Required before hosted end-to-end tests.
47. **BLOCKED** — Restore Supabase connector access to project `mfjletoyhxipmqltzpwx`. Current connector request returns permission denied; no hosted changes were made.
48. **BLOCKED** — Implement and test a Firebase-authenticated Supabase Edge Function identity bridge after access and trust policy approval. A public Supabase key is not staff identity.
49. **IN PROGRESS** — Static source inventory and review of all six Edge Functions is documented in `docs/SUPABASE_EDGE_FUNCTION_SECURITY_AUDIT.md`; handler-level negative tests and hosted configuration verification remain outstanding.

## F. Operational readiness and independent review

50. **BLOCKED** — Complete the external readiness gate: isolated staging end-to-end tests, verified backup/restore drill, independent application-security review, and qualified emergency-response review. These are separate sign-offs; passing CI cannot substitute for them.

## Current branch evidence

- Parent integration PR: #41 (dependency remediation + SOS integration).
- This task batch: PR #42, based on the PR #41 branch.
- No PR in this chain is merged by this task batch.
- No hosted Firebase or Supabase resource is changed.
- Live SOS intake, dispatch, responder notification and provider integration remain disabled.

## Stop conditions

Stop and request owner review if any test would touch the production Firebase project, if a policy decision is being inferred from a generic role, if a dispatch record lacks trusted provenance, if a report has no approved department owner, or if an external provider could be contacted.


## Additional execution evidence — 2026-12-27

- PR #44 adds deterministic synthetic concurrency, dispatch scope-matrix and audit append-only/schema tests. CI and dependency audit passed on its exact head; the full-history secret scan failed and browser smoke was still running at the time of this update. Tasks 24–26 therefore remain **IN PROGRESS**, not DONE.
- PR #45 adds canonical Firestore membership validation to the five shared-middleware Supabase Edge Functions. Exact-head checks are pending.
- A repository-only Supabase Edge Function audit is recorded in `docs/SUPABASE_EDGE_FUNCTION_SECURITY_AUDIT.md`.
- Task 49 is **IN PROGRESS**: source inventory and static review have begun; handler-level negative tests, project access and hosted verification remain outstanding.
- Task 47 remains **BLOCKED**: the checked-in Supabase project ID (`kamqkdgstmftravigdhn`) differs from the previously identified intended project (`mfjletoyhxipmqltzpwx`); owner confirmation and connector permission are required.
- No hosted resource has been changed. No production workflow has been activated.


## Verification update — 2026-12-27

- PR #44 exact head `8e6e3de565d46b8f9e490406a90b06aaf5f8b8da`: CI, dependency audit and browser smoke passed; full Git-history secret scan failed. Tasks 24–26 remain IN PROGRESS until the scan failure is diagnosed and the concurrency/audit guarantees are verified beyond the synthetic runner.
- PR #45 exact head `03c84ca3aaca8e1a3dcac60140b98f50dfaa665d`: CI, dependency audit, full-history secret scan, browser smoke and Supabase Edge policy tests all passed.
- PR #45 adds canonical active Firestore membership validation to five shared-middleware Supabase Edge Functions and includes the source-level audit document.
- Connected Supabase account lists zero projects; both candidate project lookups return permission denied. No hosted project was modified.
- PR #46 begins feature completion with a separate information-only citizen portal at `/citizen`; its checks are running.


## Policy gate update — 2026-12-27

- Task 30 is BLOCKED pending the accountable dispatch policy owner's decision on whether creator, requester and approver must be three distinct people, or whether creator and requester may be the same person while approver remains independent. The existing code only enforces requester-versus-approver separation; no broader policy is inferred.


## PR #44 exact-head verification update — 2026-12-27

- PR #44 head `85bc52a5ea8747bd73d4e792387f3d021189b555` passed CI, dependency security audit, full Git-history secret scan and cross-browser smoke tests.
- The initial secret scan findings were two synthetic idempotency labels in the test fixture inherited from the PR base commit. The fixture now uses low-entropy test labels, and `.gitleaks.toml` contains a narrowly scoped path+regex allowlist for those exact legacy fixture strings only. The full-history scan now passes; no production credential was exposed by these test strings.
- Tasks 24–26 are complete at the repository-test level. Hosted Firestore concurrency, deployed append-only enforcement and independent operational review remain separate release gates (task 50).


- **Tasks 32–35 and 42 BLOCKED:** Their implementations depend on signed-off dispatch lifecycle and capability policies (tasks 27–31 and 40–41). No role authority or transition semantics are inferred.
- **Task 43 IN PROGRESS:** A synthetic cross-organization/station role matrix has been added in `src/test/firebaseAuthorizationMatrix.test.ts`; exact-head CI verification is pending.
- **Task 48 BLOCKED:** Firebase-authenticated Supabase identity bridge work requires the confirmed Supabase project, restored connector access and owner-approved trust boundary. The current connected account has no visible project access.


- **Task 36 IN PROGRESS:** Added an inert provider outbox state-machine contract with idempotency collision handling, single-worker leases, bounded retries, retryable/permanent failure classes and dead-letter transitions. Added synthetic tests. A durable Firestore transaction adapter, monitoring/operations workflow and any provider sender are intentionally not implemented or enabled; those require staging and owner approval.


- **Task 49 update — 2026-12-27:** The source audit now records the shared provider resilience classification and Deno tests covering quota, timeout, unavailable and malformed responses for the route, route-matrix, nearby-services and FIRMS adapters. The audit remains IN PROGRESS: dedicated mocked handler-level tests for all six functions, the firebase-roles authority model and hosted configuration checks remain open.


- **Task 43 DONE:** The cross-role organization/station authorization matrix passed CI on commit `ad072ce9170b762011f7c1482db3bb54d0b4e725`. This is repository-level synthetic authorization evidence; hosted staging remains a separate gate.


## Verification update — 2026-12-27

- Task 36 is complete at the repository-contract level: the Firebase Admin outbox adapter and state machine implement durable transaction-backed idempotency, lease claims, bounded retries and dead-letter state. Tests now also reject type coercion and mismatched document/idempotency-key identity. The outbox has no worker, callable or provider sender and cannot initiate external actions.
- Task 49 remains IN PROGRESS: static source inventory and shared middleware coverage exist, but dedicated mocked handler-level negative tests for all six Supabase Edge Functions and hosted configuration review remain outstanding.
- Tasks 24–26 are DONE at the deterministic synthetic transaction-contract level. PR #44 exact-head checks, including full-history secret scan, passed. This is not hosted Firestore concurrency proof or deployed append-only enforcement.
- No production or hosted Firebase/Supabase resources were modified. No live SOS, dispatch, notification, caller tracking or evidence upload was enabled.


## Verification update — 2026-12-27 (provider outbox type-safety correction)

- Commit `4677e0ee95400f4a072cda44dc2d1a3700514337` replaces the unsafe whole-object cast in the persisted outbox parser with an explicitly constructed typed record after runtime validation.
- Exact-head GitHub Actions results observed for this commit: CI passed; Firebase Functions build and unit tests passed; Firestore rules emulator passed; shared Supabase Edge authorization/request-body tests passed; dependency security audit passed; full Git-history secret scan passed.
- Cross-browser demo-safety smoke test was still running at the time of this note.
- This correction does not enable an outbox worker, provider sender, live SOS, dispatch, or any hosted resource changes.
