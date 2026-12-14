# FireBuddy master development specification — implementation traceability

**Source:** user-provided *MASTER DEVELOPMENT PROMPT – FIREBUDDY* (902 lines, 2026-12-14).
**Baseline reviewed:** `chatgpt/reliability-reconciliation-assurance`, head `61ac46cc8e878b5c290b74abedfb07d652322c97`.
**Purpose:** map the requested product scope to repository evidence and distinguish working foundations from demo UI, disabled paths, unimplemented integrations, and owner-controlled acceptance.

## Executive status

FireBuddy is currently a React/Vite dashboard with numerous feature panels, a Firebase-oriented trusted-backend foundation, explicit demo boundaries, and substantial automated security/quality coverage. It is **not** the complete, integrated, production emergency-management ecosystem described by the master specification.

The UI currently exposes one React route (`/`) and switches between panels through local tab state. Many requested "pages" are therefore dashboard panels or previews, not independent authenticated application routes. The public citizen portal and command-centre portal are not separate applications.

### Evidence-backed status vocabulary

- **Foundation implemented:** code or policy exists; this does not imply a deployed/connected service.
- **Demo/UI only:** a visible panel or sample workflow exists; no real operational source or action is connected.
- **Disabled / fail-closed:** deliberately unavailable until an approved trusted integration exists.
- **Not implemented:** no supporting feature found in the reviewed baseline.
- **Owner / external gate:** requires a project owner, provider account, qualified reviewer, or real-device exercise; repository code alone cannot complete it.

## Requirements traceability

| Master specification area | Repository evidence at baseline | Status | Remaining work / release condition |
|---|---|---|---|
| 1–2. Product scope and existing-project analysis | `src/pages/Index.tsx`, `src/components/dashboard/*`, `src/hooks/*`, `src/integrations/*`, `src/repositories/incidentRepository.ts`, architecture gap register | Foundation implemented | Complete route-by-route and data-flow audit; preserve current panels; consolidate duplicated providers only after dependency and migration review. |
| Firebase as single source of truth; Supabase removal | Firebase client/functions and Admin repositories exist; `src/integrations/supabase/*` and `supabase/*` still exist | Partial / unresolved | Firebase is the intended authority in current architecture. Inventory every Supabase import, deployed function, migration, and data dependency. Do not delete until migration/ownership decision and safe removal plan are verified. |
| 3. Public emergency application | Dashboard contains SOS, contacts, safety guide and chat panels; demo-boundary docs say SOS and emergency chat are disabled | Demo/UI only; critical paths disabled | Separate citizen portal, authenticated citizen identity, safe offline guidance, status lookup, privacy and abuse controls are not integrated. No live SOS or emergency contact workflow. |
| SOS confirmation, GPS, evidence upload, status tracking | SOS UI lockdown and Firebase demo-boundary docs; no live submission path | Disabled / not implemented | No actual call, alert, dispatch, or live location capture in demo. Any future pilot requires an authorized service endpoint, consent, abuse controls, data retention and qualified operational approval. |
| 4. AI detection and incident intelligence | `FireDetectionPanel.tsx`, `BuildingRiskPanel.tsx`, duplicate-review backend and AI building-risk specification | Partial foundation; demo-only detection | No validated computer-vision model, camera stream, live sensor feed, calibrated severity model, or independently validated spread prediction. Human review remains mandatory. |
| Incident verification and duplicate reports | Duplicate candidate creation/queue/review callables and dashboard panel | Foundation implemented; feature gated | Default-off feature gate; no incident merging or dispatch. Requires owner-controlled configuration, real staging data policy and operational review. |
| Building fire-risk forecast | Deterministic explainable prototype and spec | Demo/prototype only | No building sensor/BMS integrations, labeled data, calibration, external validation or operational use. Missing/stale data must remain unknown. |
| 5. Command and control | `CommandOverview.tsx`, incident panels, system health panel | Demo/UI only with read foundations | No complete authenticated operational dashboard or live multi-source stream. Current incident repository adapter intentionally fails closed pending trusted list projection. |
| Live incident map | `IncidentMap.tsx`, `LiveGoogleMap.tsx` | Preview only | No live operational incident, facility, responder or vehicle positions; no verified route/traffic feed. |
| Priority queue and dispatch console | `DispatcherConsole.tsx`, dispatch summary and transactional coordinator | UI/read-only and server foundation | Mutation coordinator is not exported as callable; no dispatch provider, outbox worker, or external acknowledgement. Human approval design exists but is not operational. |
| 6. Nearby emergency facilities | `NearestStationsPanel.tsx`, `EmergencyResponsePanel.tsx`, nearby-services provider source | Partial / provider-dependent | No verified live availability/contact directory or source freshness assurance. Do not invent facility status or contact data. |
| 7. Vehicle management and live tracking | `VehicleTracker.tsx`, vehicle summary projections | Demo/read-only foundation | No authorized vehicle telemetry source, device integration, responder location tracking, or live ETA. |
| 8. Route optimisation | route and route-matrix provider functions/hooks | Partial provider source | Hosted provider configuration, traffic/closure freshness, route validation and operational approval are unverified. No dispatch routing claim. |
| 9. Emergency broadcast | Notification panel and structured notification contracts | Demo-only / not connected | No official alert publisher, geofence delivery, FCM/SMS provider acknowledgement, cancellation flow, or authorized broadcast role in production. |
| 10. Offline mode | No complete offline incident workflow found in reviewed top-level architecture | Not implemented | Build offline-safe guidance and draft-only local queue with explicit pending/sync/conflict states; never claim an unsent incident was submitted. |
| 11. Satellite/geospatial intelligence | Map preview and location panels | Not implemented as operational capability | No satellite imagery pipeline, dated imagery provenance, population exposure dataset, or validated risk heatmap. |
| 12. Analytics/reporting | Dashboard metrics and sample history | Demo-only | No verified operational dataset, audited aggregation pipeline, or exportable authoritative reports. |
| 13. Telugu/English/Hindi and accessibility | `I18nProvider.tsx`, `translations.ts`, language selector | Partial foundation | Audit translation completeness and accuracy; add professional review, keyboard/screen-reader testing, responsive and physical-device acceptance. |
| 14. Authentication and RBAC | Firebase Admin authentication, canonical membership, staff authorization, App Check, Firestore deny rules | Security foundation implemented | Public-citizen identity and all route guards are incomplete; test all roles and tenant boundaries against staging. No broadening of browser Firestore rules. |
| 15. Firebase backend/data architecture | Firebase client, callable functions, Admin Firestore repositories, audit and transaction primitives | Foundation implemented; integration partial | No complete collection-by-collection data migration or production schema acceptance. Firestore rules deny browser access; trusted handlers must authorize every read/write. |
| 16. Health and reliability | System health panel, typed health policy, structured logging sink, retry/freshness helpers | Foundation implemented; hosted operations absent | No live probes, dashboards, metrics, alert routing, backup schedule, restore drill, or measured RPO/RTO. |
| 17. UI/design | Existing responsive dashboard and dark command-centre styling | Partial | Add distinct citizen experience, authenticated routing, mobile accessibility, and remove misleading demo affordances. |
| 18. Required application pages | One route at `/`; `Index.tsx` switches 20 panels through `activeTab` | Partial | The 29 named pages are not 29 independent routes. Route architecture and role-protected page boundaries remain. |
| 19. End-to-end scenarios | Unit, emulator and browser demo-safety suites | Partial | No authorized end-to-end citizen submission, live detection, dispatch provider, broadcast delivery, offline sync, or incident-resolution operational workflow. |
| 20. Phased priorities | Security, duplicate review, risk prototype, reliability and operations docs | Partial | Reorder work around a minimal, read-only staging slice before any controlled operational pilot. |
| 21. Development rules | Demo labels, fail-closed paths, no production deployment, human-authority boundary | Foundation implemented | Preserve all non-operational constraints; production readiness remains unapproved. |

## Application surface observed

The main dashboard tab switcher in `src/pages/Index.tsx` currently exposes these panels:

- Command overview; building-risk intelligence; duplicate review; SOS alerts; fire detection; incidents; location intelligence; map preview; stations; nearby services; vehicles; callers; contact centre; incident history; notifications; AI assistant; dispatch preview; staff access; safety guide; emergency contacts.

These panels do not establish that the corresponding external service is connected. The top-level demo banner, unavailable states and explicit source/provenance labels must remain.

## Architecture and safety constraints to preserve

1. Firebase is the proposed authoritative backend. Do not maintain two competing operational databases.
2. Do not remove Supabase code until every import, deployment, migration and data dependency is mapped and an owner-approved migration/removal plan exists.
3. Browser clients must not write protected operational Firestore records. Keep server-side authentication, revocation checks, canonical membership resolution, App Check, least privilege and tenant/station scoping.
4. The transactional incident/dispatch coordinator is not an operational API. Do not export it as a callable or connect external side effects without a separate reviewed authorization and outbox design.
5. Keep live SOS, emergency calls, dispatch, responder tracking, evacuation instructions and official public broadcasts disabled in development/demo.
6. No AI output may independently trigger emergency action. Uncertain, stale, missing or unverified inputs remain unknown.
7. Do not present synthetic incidents, sample alerts, mock vehicles, or estimated risk as live data.
8. Do not claim provider delivery, incident acknowledgement, backup success, restore success or service health without provider-side evidence.
9. Keep precise citizen locations and personal information private and minimized.
10. Require qualified fire-safety, privacy and security acceptance before any proposed real-world pilot.

## Prioritized implementation sequence

### Workstream 1 — Repository baseline and integration inventory
- Map every UI panel to its hook, service, repository, callable and data source.
- Enumerate Firebase and Supabase imports, deployed functions, migrations and secrets references without exposing secret values.
- Record every feature as demo, disabled, trusted-backend read, or external-provider integration.
- Resolve the authoritative branch and PR stack before consolidating or merging.

### Workstream 2 — Read-only Firebase vertical slice
- Implement a bounded, cursor-paginated, privacy-minimized incident-list callable.
- Add contract tests and Firestore/Auth/Functions emulator tests for authorization, scope, pagination, stale data and malformed input.
- Add a typed trusted-backend incident repository adapter behind explicit staging-only configuration.
- Preserve the fail-closed behavior when the backend is not configured.
- Do not add a direct browser Firestore fallback.

### Workstream 3 — Role-protected application structure
- Introduce distinct citizen and staff route shells without enabling real emergency actions.
- Add route guards that derive authorization from trusted staff context; UI hiding is not authorization.
- Keep public safety guidance separate from command-centre staff controls.
- Audit keyboard navigation, screen-reader semantics, responsive behavior and translations.

### Workstream 4 — Demo-safe public workflow
- Build citizen-side report drafting and local-only draft state, clearly marked as demo and never submitted to an emergency service.
- Add cached general safety guidance and transparent connectivity/freshness states.
- Add status-view contracts only after a trusted read model exists.
- Keep calls, dispatch and official notifications unavailable.

### Workstream 5 — Verified provider integrations (staging owner required)
- Configure mapping, facility, weather/context and AI services only in isolated staging, with server-held secrets and quotas.
- Test provider failure, timeout, rate limit, stale data and delivery acknowledgement.
- No production credentials or operational activation.

### Workstream 6 — Operations and release assurance
- Owner-run staging backup and isolated restore exercise.
- Cloud Logging dashboard, log-based metrics, alert policy and test notification delivery.
- RPO/RTO measurement, reconciliation and recovery exercises.
- Independent security/privacy review, qualified fire-safety review and real-device QA.
- Explicit release approval before any proposed pilot.

## Owner-controlled blockers

The following cannot be truthfully completed from repository commits alone:

- Confirm a separate non-production Firebase/GCP project and owner authorization.
- Decide whether Supabase deployments/data are still in use and approve a migration/removal.
- Configure provider billing, quotas, secrets, notification channels and monitoring.
- Run backup/restore and disaster-recovery exercises and record measured outcomes.
- Supply approved, representative, labeled fire-safety data and qualified model validation.
- Obtain independent privacy/security and qualified fire-safety acceptance.
- Approve any real-world pilot and operational procedures.

## Verification record

At baseline head `61ac46cc8e878b5c290b74abedfb07d652322c97`, PR #25 reported five successful workflow runs: CI (8/8 jobs), Firestore rules emulator, cross-browser smoke tests, dependency security audit, and full Git-history secret scan. This verifies the repository checks only. It does not verify hosted staging, live providers, backup/restore, alert delivery, real-device QA, or emergency-operation readiness.

**PR #25 remains draft and unmerged.** No production deployment or emergency operation is enabled.
