# Phases C, D and E — Implementation and Acceptance

**Status:** Engineering foundations only. No trained predictive model, live building integration, durable case storage, external notification, or operational approval is claimed.

## Phase C — Model governance and validation gate

Implemented in `src/lib/riskModelGovernance.ts`:
- Requires documented model/version, target, prediction horizon, dataset, expert-label approval, temporal and geographic holdouts, calibration review, false-negative analysis, subgroup analysis, drift plan, independent reviewer, and unexpired review.
- Fails closed when evidence is absent, incomplete, malformed, future-dated, or expired.
- Keeps numerical fire-probability claims disabled by default.
- Explicitly prohibits any risk band from triggering emergency action.

Not implemented: training data, model training, calibration, predictive performance, independent fire-safety review, deployment, or monitoring. A gate passing with supplied evidence is not itself proof that the evidence is genuine; evidence must be verified by authorized reviewers.

## Phase D — Human prevention-review workflow

Implemented in `src/lib/preventionCaseWorkflow.ts`:
- Domain state machine: open → acknowledged → in-review → resolved, with controlled dismissal.
- Role check for the assigned building-safety or maintenance role.
- Requires a resolution note to close a case as resolved.
- Terminal resolved/dismissed states cannot be reopened through this transition function.

Current limitation: this is a pure in-memory/domain function. It does not authenticate a user, persist records, send email/SMS/push notifications, or create an emergency event. Production use requires server-side authorization, durable audit events, idempotency, privacy/retention review, and tested recovery.

## Phase E — Release, observability and operational readiness

The Phase E acceptance boundary is documented here. Before any real pilot:
1. Exact-head CI, typecheck, unit, browser, security and dependency checks pass.
2. Provider identity/signature validation and durable replay protection are independently tested.
3. Tenant/building isolation and role authorization pass negative tests.
4. Data freshness, provenance, provider outages, clock skew and missing-data behavior are monitored.
5. Risk rules/model version, input coverage, review outcomes, drift and false-negative investigations are auditable.
6. Rollback/disable procedure is rehearsed; feature defaults off.
7. Privacy impact, retention/deletion, data residency and threat model are approved.
8. Qualified fire-safety professional and building owner approve the pilot scope and human review procedure.
9. Any external notification is limited to authorized safety/maintenance contacts and separately approved. No AI score may trigger emergency calls, dispatch, evacuation or responder mobilization.
10. A pilot exit report records limitations, incidents, false alerts, missed findings and reviewer sign-off.

No hosted monitoring, backup/restore, real-device QA, provider integration, or external notification has been performed by this change.

## Overall feature status

| Capability | Status |
|---|---|
| Synthetic building risk prototype (A) | Implemented; exact-head CI blocker remains to resolve |
| Read-only telemetry contract (B) | Implemented as validation contract; no provider connector |
| Model governance gate (C) | Implemented; no trained/validated model |
| Human prevention case state machine (D) | Implemented as pure domain logic; no persistence/auth |
| Release and operational acceptance (E) | Criteria documented; acceptance not completed |
| Real building connection / predictive AI / emergency operations | Not implemented or authorized |
