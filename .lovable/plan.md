# FireBuddy pre-launch engineering plan (audit only)

FireBuddy is **not operational for real emergencies**. No dispatch, SOS delivery, camera detection or notification channel is connected. This audit was cut short when credits ran out. Items marked UNKNOWN were not checked.

## Verified facts (from code read on 27 Dec)
- The repo's `firestore.rules` lets anyone read incidents, vehicles, alerts, dispatches and audit logs. Any signed-in user, anonymous ones included, can write to them. Whether these rules are live in the console is UNKNOWN.
- `firestore.rules.proposed` (role claims) has not been published or tested in the emulator.
- FIRMS incidents are written from the browser (`firebase/firms.ts` → `storeDetections`). Every open tab polls every 15 minutes (`useFirmsIngestion` via `FirmsStatusBar`).
- `useStationAssignment` automatically creates station alerts in each browser for every unresolved incident.
- DispatcherConsole uses anonymous `ensureUser()` and a free-text `requestedBy`, so the actor is not a verified identity.
- `approveDispatch` makes non-atomic client writes with no role check. `writeAuditLog` swallows failures.
- `firebase-roles` needs `FIREBASE_SERVICE_ACCOUNT`, which is absent from the secret list, so it cannot work. Whether it is deployed is UNKNOWN.
- The edge functions (FIRMS, routing, places, translate, AI) have no caller authentication. The AI function only checks the Origin header.
- `firewatch-ai-assistant` and `lib/emergencyGuidance.ts` exist but are not used by `EmergencyChat`. That chat still gives canned replies, made-up building exits and says "OFFLINE MODE — READY".
- FireDetectionPanel is a `Math.random` simulation. Its voice says "Emergency services have been notified".
- SosEmergencyButton is frontend-only and shows "Simulated alert dispatched". SosAlertsPanel reads `sos_alerts`, which is locked to the backend only. Its Dispatch button changes the status directly.
- TollFree, CallerTracking, Notifications, the Overview notifications and SafetyGuide exits come from `mockData`. The default selected incident is `INC-001`.
- There is no CI (`.github` is absent). There are 3 vitest files and a Playwright config. There are two migration folders (`drizzle/`, `supabase/migrations`).
- Project memory requires fully offline operation. Most features depend on the network, and only the owner can resolve that.

## Tasks (P0 = launch blocker; OA = owner approval; PC = provider credentials/console)
1. P0 Publish least-privilege rules: run the proposed rules in the emulator, then publish. Deps: 2,3. Accept: anonymous users cannot read or write ops collections. OA+PC.
2. P0 Emulator test suite for the rules, by role and operation (`@firebase/rules-unit-testing`). Accept: every allow/deny case passes in CI.
3. P0 Trusted server identity for Firebase Admin (keyless or a reviewed secret). Deps: owner decision. Accept: `firebase-roles` verifies tokens in staging. OA+PC.
4. P0 Move FIRMS writes to a scheduled server function and remove the browser `storeDetections`. Deps: 3. Accept: no client write path, idempotent reruns. OA+PC.
5. P0 Stop browser auto-creation of station alerts (`useStationAssignment`). Make it a recommendation only, created by a server or a dispatcher. Accept: a hook test shows no write.
6. P0 Put the verified Firebase uid behind dispatch request, approve and reject, and remove free-text `requestedBy`. Deps: 3. Accept: the actor equals the token uid.
7. P0 Run dispatch approval in a server transaction with a role check. Deps: 3,6. Accept: a non-dispatcher gets 403, and the approval and the incident change succeed or fail together.
8. P0 Audit log writes must not fail silently on privileged actions. Write them on the server in the same transaction. Deps: 7.
9. P0 Label FireDetectionPanel as a SIMULATION and remove the "services notified" / "help is on the way" text and voice. Accept: a UI test asserts no notification claim.
10. P0 SOS button: remove "simulated alert dispatched", say "not connected — call 101/112", and keep SOS unassigned. Accept: text test. OA for wording.
11. P0 EmergencyChat: remove the made-up exits and the "services on their way" claim. Accept: no hardcoded building data.
12. P0 Remove or gate the SosAlertsPanel Dispatch button until an approved routing policy exists. Unassigned SOS stays unassigned. Accept: the button is hidden and covered by a test.
13. P0 Owner decision on the offline requirement versus network features. Update memory and the UI labels to match. OA.
14. P0 Add authentication and rate limiting to the public edge functions (verify a Firebase ID token or a bounded quota). Deps: 3. Accept: an unauthenticated call is rejected.
15. P1 Wire EmergencyChat to `firewatch-ai-assistant`, with fallback to `emergencyGuidance`. Accept: a test covers the offline fallback.
16. P1 AI guardrail: the assistant may recommend but never authorize dispatch. Allow no tool calls and no write path. Accept: a test shows no dispatch API reachable from the AI function.
17. P1 AI abuse controls: per-user quota and no logging of prompt content. Deps: 14.
18. P1 Clearly label mock screens (TollFree, CallerTracking, Notifications) or hide them behind a demo flag. OA.
19. P1 Remove the `INC-001` default and add an empty selection state.
20. P1 City selector versus the Hyderabad-only FIRMS box: restrict the selector or make the ingestion area per city. OA.
21. P1 Remove the dev Firestore connection test from `main.tsx` or keep it dev-only. Already dev-gated, so this is a verify-only task.
22. P1 SOS intake design: server function, consent, location precision, retention. Status stays unassigned. Deps: 3,13. OA.
23. P1 Staff identity for `sos_alerts`: a server read that verifies the Firebase role. Deps: 3,22.
24. P1 Vehicle GPS writes limited to the responder's own `vehicleId` claim. Deps: 1.
25. P1 Mark vehicle positions stale after a threshold in the UI. Accept: a unit test for the threshold.
26. P1 Error states for the routing and places functions when the provider is unconfigured. UNKNOWN whether these exist everywhere.
27. P1 Contacts: confirm Firebase anonymous auth is enabled (UNKNOWN) and add a privacy notice. PC.
28. P1 Choose a single migration system (drizzle vs supabase/migrations). Accept: documented and the other folder retired. OA.
29. P1 CI pipeline: typecheck, lint, vitest, rules emulator. Accept: runs on PR.
30. P1 Fix the existing lint errors (handover reported 16, not re-verified).
31. P1 Dependency vulnerability updates (handover reported 8, not re-verified).
32. P2 Playwright smoke tests: dashboard load, chat fallback, SOS cancel and timeout.
33. P2 Tests for lifecycle transitions that mirror the rules state machine.
34. P2 Accessibility: aria-labels on icon-only buttons (FireDetectionPanel voice toggle and others), a focus trap check, contrast audit.
35. P2 Accessibility: an announcement region for SOS countdown and alert toasts.
36. P2 i18n coverage for the new safety and disclaimer strings, with the English fallback verified.
37. P2 Privacy: data inventory (contacts, SOS, GPS, audit logs) and retention policy. OA.
38. P2 Privacy: strip caller name and phone from any client-visible feed.
39. P2 Monitoring: structured edge-function logs and error alerting. UNKNOWN tooling. PC.
40. P2 FIRMS job health: last-success timestamp shown in the UI and an alert when stale.
41. P2 Firestore backups and point-in-time recovery: enable and test a restore. UNKNOWN current state. PC.
42. P2 Database backup and restore drill for Lovable Cloud tables. UNKNOWN.
43. P2 App Check for the Firebase web app. UNKNOWN. PC.
44. P2 Lock the Google Maps browser key to approved domains (verify referrer restrictions). PC.
45. P2 Generic error body for a missing FIRMS key (it currently names the secret).
46. P3 Release checklist: staging project, rules diff review, rollback steps.
47. P3 Environment separation: preview and live currently share one backend. Plan a staging Firebase project. OA+PC.
48. P3 Incident runbook and on-call contacts. OA.
49. P3 Remove unused `mockData` exports once screens migrate.
50. P3 Update the README and AGENTS.md with the true integration status matrix.

## First 5 safe tasks for an isolated draft (no hosted changes)
1. Task 9: simulation labels and false claims removed from FireDetectionPanel.
2. Task 10: honest SOS button text, keeping SOS unassigned.
3. Task 11, then 15: honest EmergencyChat with the local offline guidance fallback, and the AI call behind a flag.
4. Task 12: gate the SOS Dispatch button.
5. Task 2: write the rules emulator tests locally against `firestore.rules.proposed`, without publishing.
