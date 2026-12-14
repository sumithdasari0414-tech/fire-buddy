# Authenticated duplicate incident review workflow

## Callable surface

- `listPendingDuplicateCandidates`: returns at most 50 allowlisted candidate fields.
- `createDuplicateCandidate`: dispatcher/admin only; accepts exactly two incident IDs and creates an advisory candidate.
- `reviewDuplicateCandidate`: dispatcher/admin only; accepts a reasoned decision of confirmed duplicate, distinct incidents, or deferred.

All callables verify the Firebase ID token with revocation checks, re-read disabled status, resolve the unique canonical staff membership, enforce App Check outside the emulator, and derive organization/station scope from that membership. The client cannot submit a UID, role, organization or station selector.

## Default-off gate

Every callable checks `FIREBUDDY_DUPLICATE_REVIEW_ENABLED === 'true'`. The default is disabled. This flag is not set by this change. The callables are present in source but no deployment or activation was performed.

## Queue projection

The server returns only candidate ID, two incident IDs, organization/station IDs, category, time difference, pending status and creation time. It does not return reporter contact data, precise locations, narratives or raw incident records. Dispatcher queries are station scoped; administrator queries are organization scoped. A bounded limit and Firestore composite indexes are configured.

## Human review invariants

- A review reason is mandatory.
- Only a pending candidate can be reviewed once.
- Candidate creation/review and their audit records are transactional.
- Neither incident record is modified by candidate creation or review.
- No automatic merge, closure, suppression, dispatch or notification occurs.

## Outstanding activation work

The flag must remain disabled until a security reviewer validates callable authorization, Firestore index deployment, audit retention, and emulator tests on the exact merge candidate. The UI is permission-aware but cannot make the backend flag active. No production rollout is approved by this implementation.
