# Firestore rules emulator verification

**Repository rules status:** fail-closed deny-all client boundary.  
**Deployment status:** not deployed or independently verified against the hosted Firebase project.

## Current rule behavior

The repository's `firestore.rules` and `firestore.rules.proposed` both deny every browser-client read and write, including all unknown collections.

This is deliberate containment. A complete station/record ownership model and independently reviewed server-side operational API do not yet exist. The rules therefore do not grant read access to viewers, responders, dispatchers, or administrators, even when a test identity carries a valid-looking role claim.

Trusted Firebase Admin SDK services bypass Firestore Security Rules. Any such service must authenticate and authorize its caller independently; Admin SDK access is not a substitute for application authorization.

## Emulator coverage

The test suite seeds synthetic documents with rules disabled, then verifies that each of these identities is denied access:

- Anonymous identity, including one carrying a forged admin claim.
- Ordinary signed-in identity without a staff role.
- Unverified identity carrying an admin claim.
- Viewer.
- Responder.
- Dispatcher.
- Administrator.

For every identity, the suite checks denied reads across incidents, sources, stations, vehicles, alerts, emergency services, dispatches, audit logs, emergency contacts, and SOS records. It also verifies denied incident creation, dispatch mutation, forged audit writes, and unknown-collection reads.

The Auth + Firestore emulator workflow additionally runs the role-change integration suite with synthetic users. That suite exercises Firebase Admin SDK custom-claim updates, refresh-token revocation, audit records, duplicate request admission, and partial-failure reconciliation using emulators only.

## What this does not prove

- The repository rules have not been deployed to Firebase.
- The currently deployed rules in the owner's Firebase project have not been independently inspected during this work session.
- The deny-all rules make browser operational reads unavailable; they are a containment boundary, not a completed role-based product authorization model.
- Emulator results do not prove hosted Firebase Auth configuration, deployed rules version, Admin SDK credential handling, backups, monitoring, or production recovery.
- No live emergency workflow is enabled or certified.

## Required before selectively restoring client access

1. Define record ownership and station boundaries for every collection.
2. Define server-owned role assignment and trusted backend operations.
3. Write explicit allow/deny tests for anonymous, unroled, unverified, viewer, responder, dispatcher, and admin identities.
4. Verify each allowed read/write against the ownership model and prevent cross-station access.
5. Keep audit creation server-only and test forged-client audit attempts.
6. Run emulator and isolated staging integration tests using synthetic data.
7. Have the Firebase project owner independently verify the project ID and deployed rules before any reviewed deployment.

Do not weaken the deny-all rules or deploy a proposed role-based ruleset merely to make the UI appear functional.
