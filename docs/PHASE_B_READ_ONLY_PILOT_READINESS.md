# Phase B — Controlled Read-Only Pilot Readiness

**Status:** Foundation in progress; no live pilot is authorized or connected.  
**Operational mode:** Read-only, disabled by default, human-reviewed.  
**Dependency:** Phase A prototype review and successful exact-head CI/security checks.

## 1. Scope

Phase B is limited to a controlled pilot that ingests building metadata and approved telemetry for preventive review. It does not ingest operational fire alarms into FireBuddy's emergency workflows and does not send notifications, dispatch resources, issue evacuation instructions, or contact emergency services.

The current implementation work provides a typed observation contract and validation boundary only. It is not a provider connector, owner-consent system, cryptographic signature verifier, or production authorization service.

## 2. Required approvals before any live data

A live connection remains blocked until all items are evidenced:

- Written building-owner or legally delegated operator authorization identifying the exact building and tenant.
- Named provider and approved product/API, documented data fields, service terms, and provider contact.
- Explicit read-only scope; no credentials capable of changing alarms, panels, BMS settings, or building controls.
- Approved data-processing purpose, lawful basis, privacy review, retention/deletion schedule, and data residency assessment.
- Security review of provider authentication, signed payloads where supported, replay protection, rate limits, secrets handling, and incident response.
- Tenant/building access-control design enforced server-side and negative authorization tests.
- Qualified fire-safety professional approval of the observation taxonomy and review actions.
- Named pilot owner, test window, rollback/disable procedure, and written acceptance.

No approval is implied by a user asking to start development.

## 3. Data contract

Every observation must include:
- Stable observation identifier and provider identifier.
- Tenant and building scope supplied by trusted server-side authorization, not accepted from browser input.
- Observation kind, value, canonical unit, schema version.
- Provider/source reference, observed timestamp, received timestamp.
- Provenance/quality state and source identity evidence.

Initial allowed kinds are ambient temperature, relative humidity, detector health, panel fault, and inspection status. Environmental observations must distinguish ambient/outdoor from indoor measurements in a future provider-specific extension; ambient values must never be rendered as indoor measurements.

## 4. Validation requirements

- Disabled integration returns no data and performs no network request.
- Provider, tenant, and building scope must match an active authorization record.
- Authorization is exact-building and exact-tenant scoped, expires, and grants only `observations:read`.
- Unknown provenance, unsupported schema, invalid units, malformed identifiers, stale observations, and future timestamps are rejected.
- Duplicate/replayed event identifiers must be rejected by the server adapter using a durable idempotency store before a live pilot.
- Provider authentication and signature verification must happen server-side; this client-safe validation module is not a substitute.
- Rejected or missing data must produce an unknown/data-quality state, never a reassuring low-risk result.

## 5. Data and security boundaries

- Never expose provider secrets or service-account credentials to the browser.
- Never accept tenant/building authorization claims from the client as authoritative.
- Do not use resident identity, individual movement, or household schedules for risk assessment.
- Do not persist observations until the authoritative store, access policy, retention, and audit model are approved.
- Keep actual fire alarms and certified alarm receiving/dispatch processes separate from preventive AI assessments.

## 6. Implementation status

| Item | Status |
|---|---|
| Typed read-only adapter contract | Implemented in code |
| Exact-scope authorization validator | Implemented as pure validation; not a production auth service |
| Observation schema/unit/timestamp checks | Implemented as pure validation |
| Disabled-by-default pilot gate | Implemented |
| Unit tests for scope, expiry, freshness, quality, and units | Added; execution pending |
| Provider-specific adapter | Not implemented |
| Owner authorization evidence | Not supplied |
| Provider credentials / API agreement | Not supplied |
| Server-side signature/replay verification | Not implemented |
| Tenant-isolated storage and audit trail | Not implemented |
| Privacy/security acceptance | Not completed |
| Live pilot | Blocked |

## 7. Exit criteria

Phase B may be called pilot-ready only after all approvals in Section 2 are recorded, provider-specific server adapter tests pass, tenant isolation is independently tested, and the pilot owner signs off on the rollback plan. No AI risk band may be treated as an actual fire alarm or emergency dispatch instruction.
