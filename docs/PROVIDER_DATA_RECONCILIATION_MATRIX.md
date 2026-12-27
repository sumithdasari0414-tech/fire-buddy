# FireBuddy provider and operational-data reconciliation matrix

**Status:** repository-level design contract only. No hosted reconciliation worker, provider write-back, dispatch automation or production data access is enabled.

## Authority and source-of-truth matrix

| Data domain | Authoritative source | Read projection | Reconciliation rule | Failure state |
|---|---|---|---|---|
| Staff identity | Firebase Authentication token + canonical Firestore membership | Minimal active staff context | Token UID must match exactly one active membership; no role claim can override membership | Denied / unknown |
| Organization and station ownership | Server-managed canonical membership and immutable record scope | Server-authorized DTO | Never infer ownership from name, GPS proximity, caller input or display label | Denied / quarantined |
| Citizen SOS intake | Trusted Firebase callable receipt and server-created incident record | Owner-only minimal status; unassigned intake excluded from station feeds | Idempotency receipt binds authenticated UID, request fingerprint and incident ID | Unconfirmed / retry with same key |
| Incident lifecycle | Firestore incident record plus append-only event/audit records | Authorized minimal incident summary | Versioned transaction; event and audit must commit atomically with state change | Conflict / manual review |
| Dispatch lifecycle | Firestore dispatch record and linked incident scope | Read-only summary | Organization and station must match; approval identity and expected versions must validate | Denied / conflict |
| Station directory | Proposed organizations/{organizationId}/stations canonical subcollection | Minimal station ID/name/city | Compare collection path and station ID against approved membership; staging schema verification required | Unknown / unavailable |
| Vehicle directory | Root vehicles record with immutable organizationId and stationId | Minimal label/status only | Verify tenant and station membership; do not expose live coordinates, crew or route | Unknown / stale / denied |
| Map and route context | External map/routing provider response | Provider-labelled route/context | Preserve provider status, request time and response validation; never imply dispatch authorization | Unavailable / partial |
| Nearby services | External Places provider response | Bounded service projection | Do not fabricate results; retain partial-provider failure state | Empty / partial / unavailable |
| FIRMS fire detections | NASA FIRMS acquisition timestamp and provider response | Normalized detection with source/freshness metadata | Deduplicate by stable observation identity; acquisition time is not query time | Stale / unknown / provider unavailable |
| Weather context | Named weather provider and observation/forecast timestamp | Environmental context with provenance | Keep observation distinct from forecast and outdoor distinct from indoor | Stale / unknown |
| Building observations | Authorized building/sensor source | Quality-labelled observation | Reject malformed/future values; conflicting independent values require human verification | Unknown / conflict |
| Prevention case | Human-owned prevention workflow and audit projection | Minimal case state | AI remains advisory; no dispatch or emergency instruction | Needs human review |
| Evidence attachment | Future owner-authorized storage workflow | Metadata-only reference | Owner binding, explicit consent, content validation/scanning, retention and access audit required | Disabled until approved |

## Reconciliation invariants

1. A newer receive timestamp does not make an older source observation newer.
2. Source observation time, provider receive time, query observation time and UI render time are separate fields.
3. Missing, malformed, future-dated or conflicting data is unknown or conflict, never silently healthy.
4. No provider result overwrites canonical identity, tenant ownership, station assignment, incident lifecycle or dispatch authority.
5. Replays must preserve the original request fingerprint and result; changed content under the same idempotency key is a conflict.
6. A failed audit append must not leave the corresponding lifecycle mutation committed.
7. Provider failures are classified and surfaced; no fallback invents locations, routes, stations, vehicles or fire detections.
8. Reconciliation workers, outbox senders and dead-letter processors must be idempotent, bounded, observable and disabled until policy approval.
9. Manual review is required for ownership conflicts, source conflicts, duplicate candidates and unverified high-impact observations.
10. No AI risk score, map result, weather observation or provider response may authorize assignment, dispatch, evacuation or emergency notification.

## Release boundary

This matrix is a design artifact. It does not attest to live provider connectivity, actual deployed collection schemas, source freshness, a running reconciliation worker or operational readiness.
