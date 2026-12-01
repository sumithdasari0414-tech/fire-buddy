# FireBuddy — Lovable Parallel Development Handover

Status: **NOT READY FOR REAL-WORLD DISPATCH.** Nothing was deployed, published, or connected to live dispatch. No production Firebase or backend data was changed in this assignment.

## 1. Repository baseline
- Branch: single agent branch (branching/force-push not available here; changes limited to isolated new files).
- Baseline commit before this work: `7571d29 Lock down SOS alerts access`.
- Stack: Vite + React 18 + TypeScript + Tailwind/shadcn, Vitest, Playwright config present.

## 2. Architecture discovered
- Single route `/` (`src/pages/Index.tsx`) with tabbed dashboard panels in `src/components/dashboard/` (~4.3k lines).
- **Firebase/Firestore** (web SDK, `src/integrations/firebase/`): incidents, sources, stations, vehicles, alerts, emergencyServices, dispatches, auditLogs, emergencyContacts. Live rules: `firestore.rules`; least-privilege proposal (unpublished, not emulator-tested): `firestore.rules.proposed`.
- **Staff auth**: Firebase email/password + custom-claim roles (viewer/responder/dispatcher/admin) via `supabase/functions/firebase-roles` — **not deployed; needs `FIREBASE_SERVICE_ACCOUNT` + `FIREBASE_BOOTSTRAP_ADMIN_EMAIL`.** Keyless Google Cloud connector path was blocked (WIF audience unavailable).
- **Backend functions** (Lovable Cloud): `fetch-firms-fires` (NASA FIRMS, Hyderabad bbox), `compute-route`, `route-matrix`, `nearby-emergency-services` (Google Routes/Places), `translate-ui`, `firebase-roles`.
- **Lovable Cloud table** `sos_alerts`: now readable/updatable by signed-in backend users only (public access removed in commit `7571d29`).
- Dispatch service (`src/services/dispatchService.ts`): external adapter intentionally unavailable.
- No outbox/retry queue, monitoring/analytics module, or CAD integration exists. Incident subscriptions use capped retry/backoff.

## Documents requested but NOT found
FIREBUDDY_FINAL_ENGINEERING_AND_RELEASE_READINESS_REPORT.md, RELEASE_DEFECT_REGISTER.md, FIREBUDDY_FINAL_GO_NO_GO_RELEASE_ACCEPTANCE_REPORT.md, FIREBUDDY_PUBLIC_RELEASE_PACKAGING_AND_LAUNCH_REPORT.md, FIREBUDDY_FINAL_PROGRAMME_CLOSURE_AND_LAUNCH_HANDOVER_REPORT.md. Tests `DR_READINESS.test.ts` and `recoveryReadiness.test.ts` **do not exist in this repository** — they likely live only in the Freebuff copy, so they could not be investigated here.

## 3–6. Work completed / files changed / tests
| File | Change |
|---|---|
| `src/test/firebuddyLogic.test.ts` | NEW — 10 tests: lifecycle order incl. dispatcher-approval step, terminal state, unknown-status fallback, refusal to write without Firebase config, FRP severity thresholds, incident mapping (coords, legacy status aliases, severity fallback). Firebase/backend clients mocked; no live calls. |
| `docs/FIREBUDDY_LOVABLE_PARALLEL_DEVELOPMENT_HANDOVER.md` | NEW — this report. |
Earlier in this session (already committed): leaked-password check enabled on sign-up; `sos_alerts` public read/write policies removed.
No existing tests needed repair.

## 7. Verification results (executed 2026-12-01)
| Check | Command | Result |
|---|---|---|
| Unit tests | `npx vitest run` | exit 0 — 2 files, 11 tests passed |
| Production build | `npx vite build` | exit 0 (chunk-size warning only) |
| Lint | `npx eslint .` | **27 problems (16 errors, 11 warnings)** — mostly `no-explicit-any`, empty catch blocks, shadcn boilerplate; pre-existing, not fixed |
| Dependency audit | `npm audit --omit=dev` | vulnerable ranges reported: @remix-run/router, brace-expansion, cross-spawn, glob, lodash, minimatch, nanoid, picomatch |
| Secret scan | `rg` for key patterns | only the Firebase web API key in `client.ts` (public by design; restrict by HTTP referrer in Google Cloud) |
| Not run | Firestore rules emulator tests, browser e2e, a11y audit, staging | no emulator/staging environment available |

## 8. Remaining defects (confirmed by reading code)
1. `mapFirestoreIncident` places incidents with no `location` at lat/lng **0,0** — a misleading position. Should be flagged as "location unknown" and hidden from the map.
2. Same mapper invents `falseAlarmScore` (25/5) and `spreadPrediction: "moderate"` when absent — violates the "no fabricated data" rule; should show "not assessed".
3. `SosAlertsPanel` will now show no alerts until staff sign in to Lovable Cloud (staff sign in to Firebase, a separate system). Decide: move SOS alerts to Firestore or add Cloud staff sign-in.
4. Live `firestore.rules` still allow any anonymous signed-in user to write incidents/vehicles/dispatches/alerts.
5. Browser-side FIRMS ingestion and station-alert writes must move to a trusted backend before the proposed rules can be published (they would break).
6. Lint errors and dependency vulnerabilities above.

## 9. External dependencies
Firebase service-account credential or Firebase Cloud Functions (Blaze billing) for trusted writes; Firebase anonymous auth setting; Google Cloud Translation key (optional); Google Maps key referrer restrictions; authorised fire-service integration (none exists).

## 10. Potential merge conflicts
New files only — none expected. If Freebuff has its own `src/test/` setup or `docs/`, merge by adding files.

## 11. Integration instructions
Copy the two new files into the primary repo; run `npx vitest run`. No dependency or config changes.

## 12. Release acceptance matrix
| Feature | Status | Evidence | Freebuff action |
|---|---|---|---|
| NASA FIRMS retrieval | IMPLEMENTED AND VERIFIED (earlier live call returned real detections) | prior audit | none |
| FIRMS → Firestore ingestion | PARTIALLY IMPLEMENTED (browser writes) | code | move to trusted backend |
| Incident lifecycle logic | IMPLEMENTED AND VERIFIED (unit) | new tests | none |
| Lifecycle Firestore writes | BLOCKED BY EXTERNAL DEPENDENCY (rules/roles) | prior permission errors | rules + roles |
| Routing / nearby services | IMPLEMENTED AND VERIFIED (live endpoint calls in prior audit) | prior audit | none |
| Vehicle GPS tracking | IMPLEMENTED BUT NOT VERIFIED (no real vehicles) | — | needs real devices |
| Dispatcher approval / audit logs | IMPLEMENTED BUT NOT VERIFIED | Firestore denied writes | rules + roles |
| External dispatch | NOT IMPLEMENTED (deliberate) | adapter stub | OWNER APPROVAL REQUIRED |
| Staff roles | BLOCKED BY EXTERNAL DEPENDENCY | function not deployed | credentials |
| Emergency contacts | IMPLEMENTED BUT NOT VERIFIED | anon auth disabled | enable auth |
| Multilingual | PARTIALLY IMPLEMENTED (Hindi verified; others fall back to English) | prior check | translation key |
| SOS alerts (Cloud) | IMPLEMENTED BUT NOT VERIFIED after lockdown | defect 3 | owner decision |
| Firestore rules | OWNER APPROVAL REQUIRED (proposal unpublished) | — | emulator test + publish |

## FREEBUFF WORKLOAD REDUCTION
| Original task | Completed here | Evidence | Remaining | Est. effort saved (estimate) |
|---|---|---|---|---|
| Unit tests for lifecycle/severity/mapping | 10 tests | vitest 11/11 pass | component + e2e tests | ~2–3 h |
| Discovery + doc inventory | done | this report | locate missing reports in Freebuff | ~1–2 h |
| Verification run (build/lint/audit/secrets) | done | §7 | fix lint + deps | ~1 h |
| Supabase security findings | leaked-password check + SOS lockdown | scan cleared | defect 3 decision | ~1 h |
| DR_READINESS / recoveryReadiness tests | not possible | files absent | Freebuff must investigate | 0 |
