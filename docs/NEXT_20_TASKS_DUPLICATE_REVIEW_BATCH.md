# FireBuddy — next 20 engineering tasks

**Branch:** `chatgpt/duplicate-incident-human-review`  
**Scope:** authenticated duplicate-candidate review, development-only.  
**Production activation:** not performed. The `FIREBUDDY_DUPLICATE_REVIEW_ENABLED` flag remains unset by this change.

| # | Task | Implementation status |
|---:|---|---|
| 1 | Verify Firebase ID token at the callable boundary | Implemented through the existing Admin Auth verifier |
| 2 | Enforce token revocation checks | Implemented |
| 3 | Re-read Auth user disabled state | Implemented |
| 4 | Resolve unique canonical staff membership | Implemented; ambiguous membership fails closed |
| 5 | Restrict candidate operations to dispatcher/admin | Implemented server-side |
| 6 | Derive organization and station scope from membership | Implemented; no client scope selector |
| 7 | Require App Check outside Firebase emulator | Implemented |
| 8 | Keep duplicate-review feature disabled by default | Implemented; exact opt-in environment flag required |
| 9 | Validate candidate-creation request shape | Implemented; exactly two incident IDs |
| 10 | Validate IDs and reject path/control-character input | Implemented |
| 11 | Match only same-organization/station/category reports within a bounded time window | Implemented in transaction service |
| 12 | Create candidate and audit record atomically | Implemented |
| 13 | Add bounded pending-queue callable | Implemented; maximum 50 records |
| 14 | Return an explicit privacy-minimized candidate DTO | Implemented; raw fields are not forwarded |
| 15 | Scope dispatcher queue to assigned stations | Implemented |
| 16 | Scope administrator queue to the canonical organization | Implemented |
| 17 | Configure required Firestore composite indexes | Index definitions added; not deployed |
| 18 | Add typed Firebase client adapters and response validation | Implemented |
| 19 | Add dashboard navigation, role-aware panel, review reason and manual refresh | Implemented |
| 20 | Add unit, component and emulator coverage; run exact-head gates | Passed on code head `c523016c5c317a80a7b33c4332f59bfc41a4aeea`: CI 8/8, 81 files/411 tests, Firestore/Auth/Functions emulator, cross-browser smoke, dependency audit and secret scan |

## Verification record

The exact code head `c523016c5c317a80a7b33c4332f59bfc41a4aeea` passed all required CI jobs (8/8), 411 tests across 81 files, the Firestore/Auth/Functions emulator integration suite, cross-browser demo-safety smoke tests, dependency security audit and full Git-history secret scan. The system-status strip was compacted after the first browser run found mobile viewport overlap; the rerun passed.

## Safety and non-claims

- Candidate decisions do not merge, close, suppress, or modify either incident.
- No dispatch, emergency notification, evacuation, or responder mobilization is triggered.
- No production Firebase deployment or feature-flag activation occurred.
- Firestore index definitions are in source only; index deployment remains an owner-controlled release step.
- The UI is not an authorization boundary; every callable revalidates identity and membership.
- Passing code checks does not replace privacy/security review or qualified fire-safety acceptance.
