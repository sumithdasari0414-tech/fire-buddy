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
70. **IN PROGRESS** — Run full exact-head Functions CI and browser/emulator checks. Acceptance: all required workflows pass on this branch head.

## C. Data minimization and privacy projections

71. **NOT STARTED** — Add incident-summary allowlist tests for private contact and exact location fields. Acceptance: forbidden fields never appear in DTO output.
72. **NOT STARTED** — Add dispatch-summary allowlist tests for responder, vehicle and route fields. Acceptance: forbidden fields never appear in DTO output.
73. **NOT STARTED** — Add malformed timestamp and invalid status projection tests. Acceptance: malformed source values are omitted or normalized to unknown.
74. **NOT STARTED** — Add structured logger tests for free-text and secret-like values. Acceptance: arbitrary payloads are rejected.
75. **NOT STARTED** — Add tests proving log output is immutable. Acceptance: emitted records cannot be mutated after construction.
76. **NOT STARTED** — Define retention periods for incident, dispatch, audit and operational logs. Acceptance: owner-approved schedule with legal basis and deletion controls.
77. **BLOCKED** — Approve data classification and retention policy. Required: accountable owner/legal/privacy reviewer decision.

## D. Authorization architecture and abuse resistance

78. **DONE** — Inventory all 13 callable exports and map each to its authentication/authorization path. Evidence: `docs/CALLABLE_SECURITY_INVENTORY.md`. Acceptance: no operational callable is unclassified.
79. **DONE** — Static review confirms all 13 callable exports configure the shared App Check policy. Hosted enforcement remains unverified; see `docs/CALLABLE_SECURITY_INVENTORY.md`. Acceptance: emulator and staging negative tests reject missing/invalid App Check.
80. **BLOCKED** — Staff callables use revocation and disabled-account checks, but citizen SOS does not yet use an equivalent citizen-specific check. Keep citizen intake disabled until implemented and tested. Acceptance: revoked and disabled identities deny.
81. **NOT STARTED** — Add bounded request-size and field-count validation to all callable inputs. Acceptance: oversized payloads are rejected before database reads.
82. **NOT STARTED** — Add per-identity and per-network abuse controls for citizen report intake. Acceptance: documented quotas, throttling and abuse telemetry.
83. **NOT STARTED** — Add replay and idempotency policy across citizen intake and operational commands. Acceptance: duplicate requests do not create duplicate records or actions.
84. **NOT STARTED** — Verify server timestamps and trusted source provenance are applied only server-side. Acceptance: client timestamps/provenance cannot override server values.
85. **BLOCKED** — Approve privacy-preserving rate-limit key strategy and retention. Required: owner/privacy review before storing abuse signals.

## E. Dispatch lifecycle — policy-gated

86. **BLOCKED** — Approve dispatch creator/requester/approver role separation.
87. **BLOCKED** — Approve canonical dispatch creation capability and eligible incident states.
88. **BLOCKED** — Approve dispatch rejection authority and reason taxonomy.
89. **BLOCKED** — Approve responder acceptance, en-route, arrival and completion evidence model.
90. **BLOCKED** — Approve vehicle assignment ownership, availability and conflict policy.
91. **NOT STARTED** — Implement dispatch creation after tasks 86–87 are signed off.
92. **NOT STARTED** — Implement dispatch rejection after task 88 is signed off.
93. **NOT STARTED** — Implement responder lifecycle transitions after task 89 is signed off.
94. **NOT STARTED** — Implement vehicle assignment after task 90 is signed off.
95. **BLOCKED** — Obtain emergency-response domain review of the full dispatch lifecycle before any operational use.

## F. Hosting, integrations and independent assurance

96. **BLOCKED** — Create a separate Firebase staging project. Production project `fire-buddy-f33c5` must not be used for staging writes.
97. **BLOCKED** — Restore authorized Supabase connector access to project `mfjletoyhxipmqltzpwx`.
98. **NOT STARTED** — Audit all Supabase Edge Functions after project access is restored.
99. **BLOCKED** — Complete an isolated staging E2E suite and backup/restore drill with synthetic data.
100. **BLOCKED** — Obtain independent security and emergency-response sign-offs before any live activation.

## Safety and release boundary

- No Firebase or Supabase hosted resource is changed by this batch.
- No rules are published and no deployment is performed.
- No real dispatch, emergency provider or responder is contacted.
- AI recommendations remain advisory and cannot assign jurisdiction or authorize dispatch.
- Citizen SOS remains a report-only intake flow; unassigned reports remain unassigned.
- This register is not a launch approval or evidence of operational readiness.
