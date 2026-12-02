# Firestore rules emulator verification

**Status:** active repository rules have passed the emulator authorization suite. They have not been deployed to a Firebase project.

## What changed

The repository's active `firestore.rules` file now uses custom-claim roles and least-privilege access instead of public reads and broad signed-in writes. The Firebase Emulator configuration and CI test script load this active rules file.

## Emulator coverage

The CI suite verifies:
1. Anonymous users cannot read incidents, even with a forged admin claim.
2. Ordinary signed-in users without a staff role cannot read incidents.
3. Unverified email accounts cannot gain staff access from an admin claim.
4. Viewers can read operational incidents.
5. Viewers cannot create incidents.
6. Viewers cannot read audit logs.
7. Dispatchers can read audit logs.
8. Responders can acknowledge an unverified incident.
9. Responders cannot approve dispatches.
10. Dispatchers can approve pending dispatches.
11. Responders can update only their assigned vehicle location.
12. Responders cannot update another vehicle.
13. Responders cannot create station alerts.
14. Dispatchers can create station alerts.
15. Responders can add a bounded emergency-service cache entry.
16. Admins can read and create station registry entries.
17. Anonymous users cannot read private emergency contacts.
18. The contact owner can read their own contact.
19. Another signed-in user cannot read that contact.
20. Client access to the SOS collection is denied by default.

## What this does not prove

- The rules are not deployed to Firebase and no production Firebase project was modified.
- Emulator tests prove the tested authorization cases, not every application workflow.
- Existing app flows must be exercised with each role in a disposable/staging project, especially incident lifecycle actions, vehicle tracking, alert acknowledgements, dispatch approval, audit reads/writes, emergency contacts and trusted backend ingestion.
- Custom claims must be assigned only by the trusted Firebase Admin SDK role service.
- Any backend using Admin SDK credentials must keep those credentials server-side and independently enforce caller authorization.
- Review the deployed Firebase project ID and active rules version before any production change.

Do not deploy the rules until role-based end-to-end compatibility checks pass and the repository owner approves the production change.
