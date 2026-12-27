# FireBuddy — engineering tasks 51–100

**Batch:** authorization and operational-safety hardening.
**Parent:** PR #42 (dispatch station and approval invariants).
**This batch branch:** `chatgpt/prompt31-authz-runtime-hardening`.
**Scope:** repository code, pure policy functions, synthetic tests and documentation only.

**Status definitions:** DONE means code is implemented and exact-head automated checks pass; IN PROGRESS means code exists but exact-head verification is pending; BLOCKED means an owner decision, separate environment or independent human action is required; NOT STARTED means no implementation evidence exists.

## A. Runtime authorization input validation

51. **DONE** — Reject malformed identity provider values without throwing. Acceptance: non-string and blank provider fields deny.
52. **DONE** — Require the Firebase Auth disabled-state check to be explicitly false. Acceptance: true, missing or indeterminate values deny.
53. **DONE** — Validate resource scope object shape before dereferencing it. Acceptance: null and array resources deny.
54. **DONE** — Validate allowed-role lists against the canonical role vocabulary. Acceptance: malformed or unknown roles deny.
55. **DONE** — Preserve anonymous identity rejection. Acceptance: anonymous provider cannot pass staff authorization.
56. **DONE** — Preserve verified-email requirement. Acceptance: unverified identity is denied.
57. **DONE** — Preserve organization equality checks. Acceptance: cross-organization access is denied.
58. **DONE** — Preserve explicit station membership checks. Acceptance: station-scoped non-admin access requires canonical station membership.
59. **DONE** — Add tests for malformed identity, resource and role inputs. Acceptance: no malformed input causes an uncaught exception.
60. **DONE** — Add tests for indeterminate Auth disabled state. Acceptance: only explicit enabled-account state proceeds.

## B. Department and station projection hardening

61. **DONE** — Bind station projection authorization to station IDs on canonical membership. Acceptance: caller-provided station lists cannot widen membership scope.
62. **DONE** — Validate station scope list entries. Acceptance: malformed IDs deny.
63. **DONE** — Validate department capability grant object shape. Acceptance: unexpected fields deny.
64. **DONE** — Validate capability names against the canonical allowlist. Acceptance: unknown capabilities deny.
65. **DONE** — Validate capability grant organization binding. Acceptance: cross-organization grants deny.
66. **DONE** — Reject duplicate capability grants. Acceptance: duplicate grants are treated as invalid membership.
67. **DONE** — Reject unknown requested capabilities. Acceptance: a caller cannot invent a capability name.
68. **DONE** — Add station-scope widening regression tests. Acceptance: a forged station list cannot authorize another station.
69. **DONE** — Add malformed capability regression tests. Acceptance: extra fields, duplicates and invalid names deny.
70. **DONE** — Exact-head CI, Functions tests, dependency audit, full-history secret scan, Firestore emulator and browser smoke passed on code commit `fb4aa0f5543ec306165bb1273aabe014d3d6c9d9`. Acceptance: all required workflows pass on this branch head.

## C. Data minimization and privacy projections

71. **DONE** — Add incident-summary allowlist tests for private contact and exact location fields. Acceptance: forbidden fields never appear in DTO output.
72. **DONE** — Add dispatch-summary allowlist tests for responder, vehicle and route fields. Acceptance: forbidden fields never appear in DTO output.
73. **DONE** — Add malformed timestamp and invalid status projection tests. Acceptance: malformed source values are omitted or normalized to unknown.
74. **DONE** — Add structured logger tests for free-text and secret-like values. Acceptance: arbitrary payloads are rejected.
75. **DONE** — Add tests proving log output is immutable. Acceptance: emitted records cannot be mutated after construction.
76. **BLOCKED** — Retention decision pack is prepared; numeric periods and deletion controls require accountable owner and privacy/legal approval. Acceptance: owner-approved schedule with legal basis and deletion controls.
77. **BLOCKED** — Approve data classification and retention policy. Required: accountable owner/legal/privacy reviewer decision.

## D. Authorization architecture and abuse resistance

78. **DONE** — Inventory all 13 callable exports and map each to its authentication/authorization path. Evidence: `docs/CALLABLE_SECURITY_INVENTORY.md`. Acceptance: no operational callable is unclassified.
79. **BLOCKED** — Static review confirms all 13 callable exports configure the shared App Check policy; hosted enforcement and missing/invalid App Check negative tests require isolated staging and owner-controlled App Check registration.
80. **DONE** — Citizen-specific authentication now checks ID-token revocation, re-reads the Auth user, rejects disabled/mismatched accounts and anonymous providers without requiring staff-only verified email. Synthetic tests cover these cases; hosted callable verification remains a staging gate.
81. **DONE** — All 13 callable endpoints now run bounded payload validation before endpoint-specific database access. Limits cover serialized bytes, depth, node count, object keys, array length and string length; synthetic tests cover boundary violations.
82. **BLOCKED** — Abuse-control design is drafted, but per-account/network quotas and telemetry must wait for task 85 privacy/retention approval.
83. **DONE** — Citizen intake, incident commands and dispatch commands now use transactional idempotency receipts, request fingerprints and replay/conflict handling. Synthetic tests cover exact replay, key reuse conflicts and atomic rollback.
84. **DONE** — Citizen callable fixes source server-side; intake stamps timestamps and provenance on the server; draft parser rejects client-supplied source, ownership, timestamp, severity and routing fields.
85. **BLOCKED** — Draft abuse-control design is documented; owner/privacy approval is required before selecting pseudonymous keys, quotas, retention or collecting network signals.

## E. Dispatch lifecycle — policy-gated

86. **BLOCKED** — Approve dispatch creator/requester/approver role separation.
87. **BLOCKED** — Approve canonical dispatch creation capability and eligible incident states.
88. **BLOCKED** — Approve dispatch rejection authority and reason taxonomy.
89. **BLOCKED** — Approve responder acceptance, en-route, arrival and completion evidence model.
90. **BLOCKED** — Approve vehicle assignment ownership, availability and conflict policy.
91. **BLOCKED** — Dispatch creation depends on signed-off creator/approver separation and canonical creation authority (tasks 86–87).
92. **BLOCKED** — Dispatch rejection depends on an approved rejection authority and reason taxonomy (task 88).
93. **BLOCKED** — Responder lifecycle transitions depend on an approved evidence and operational-state model (task 89).
94. **BLOCKED** — Vehicle assignment depends on approved ownership, availability and conflict rules (task 90).
95. **BLOCKED** — Obtain emergency-response domain review of the full dispatch lifecycle before any operational use.

## F. Hosting, integrations and independent assurance

96. **BLOCKED** — Create a separate Firebase staging project. Production project `fire-buddy-f33c5` must not be used for staging writes.
97. **BLOCKED** — Restore authorized Supabase connector access to project `mfjletoyhxipmqltzpwx`.
98. **BLOCKED** — Repository-level static audit of all six Edge Functions is documented; hosted configuration and provider verification in `docs/SUPABASE_EDGE_FUNCTION_SECURITY_AUDIT.md`; hosted configuration review and provider verification remain blocked pending authorized Supabase project access.
99. **BLOCKED** — Complete an isolated staging E2E suite and backup/restore drill with synthetic data.
100. **BLOCKED** — Obtain independent security and emergency-response sign-offs before any live activation.

## Safety and release boundary

- No Firebase or Supabase hosted resource is changed by this batch.
- No rules are published and no deployment is performed.
- No real dispatch, emergency provider or responder is contacted.
- AI recommendations remain advisory and cannot assign jurisdiction or authorize dispatch.
- Citizen SOS remains a report-only intake flow; unassigned reports remain unassigned.
- This register is not a launch approval or evidence of operational readiness.


## Verification update — 2026-12-27

- PR #45 exact head `03c84ca3aaca8e1a3dcac60140b98f50dfaa665d` passed CI, dependency audit, full-history secret scan, browser smoke and Supabase Edge policy tests.
- PR #45 requires exactly one active canonical Firestore staff membership for the five shared-middleware Edge Functions and denies stale/mismatched role claims.
- PR #46 begins the feature-completion workstream with a separate information-only citizen portal and safety-boundary tests; verification is pending.
- Hosted Firebase/Supabase projects remain untouched. Production project `fire-buddy-f33c5` is not used for staging.


## Blocker reclassification — 2026-12-27

- Task 76 is BLOCKED pending an owner-approved retention schedule and qualified privacy/legal review. The decision pack is drafted; selecting numeric periods or enabling deletion without approval would be an unsafe policy assumption.
- Task 79 is BLOCKED pending an owner-controlled staging Firebase project and App Check registration. Static policy wiring exists; hosted enforcement cannot be established from repository tests.


- **Task 98 update — 2026-12-27:** Shared provider resilience classification and Deno tests now cover quota, timeout, unavailable, malformed response and stale/future timestamps across the routing, route-matrix, nearby-services and FIRMS adapter foundations. Dedicated request-level negative tests for all six Edge Functions and hosted configuration review remain outstanding; task 98 stays IN PROGRESS.
