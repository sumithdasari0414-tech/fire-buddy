# Citizen SOS central-intake ownership policy — approval required

## Current behavior

Citizen SOS intake writes the canonical `incidents/{incidentId}` record, the
`incidentIntakeRequests/{requestId}` idempotency receipt, and an
`auditLogs/{eventId}` creation event in one trusted backend transaction.
The incident is deliberately stored with:

- `organizationId: null`
- `stationId: null`
- `routingStatus: "unassigned"`

The existing staff authorization model resolves exactly one active membership
at `organizations/{organizationId}/staff/{uid}`. Memberships carry a role and
a bounded `stationIds` list. Resource reads authorize against the
organization and station ownership stored on the incident itself. There is no
central-intake role, central organization, or cross-organization queue
authorization policy in the current model.

Consequently, an unassigned SOS incident cannot safely be included in an
organization or station feed. It must not be made visible by treating a null
organization as a wildcard, using a caller-supplied organization ID, or
broadcasting it to every station.

## Proposed design for approval

1. Introduce an explicit, separately granted `central_intake` capability
   (or a formally designated central-intake organization) in canonical staff
   membership. It must not be inferred from `admin`, `dispatcher`, or
   `stationIds`.
2. Add a dedicated server-side, bounded, paginated central-intake projection.
   It returns only unassigned citizen reports and a minimal DTO: incident ID,
   source, category, coordinates, accuracy, report timestamp, verification
   status, and routing status. It must not expose caller identity or contact
   data.
3. Authenticate the Firebase user, re-check disabled/revoked state, resolve
   exactly one canonical membership, and require the explicit central-intake
   capability on every page request. Record every queue read and every
   assignment decision in the immutable audit log.
4. Provide an explicit review-and-assign command. The operator must choose an
   organization and station from server-verified resources, provide a reason,
   and pass an expected incident version. The server validates that the
   operator is permitted to route into that organization and station, then
   atomically updates ownership and writes the audit event.
5. After assignment, the ordinary organization/station incident feed becomes
   eligible to show the incident through the existing resource authorization
   policy. Before assignment, no station receives it.
6. Add rate limits, abuse controls, App Check enforcement, retention rules,
   and emulator tests for cross-tenant denial, ambiguous membership, stale
   assignment versions, audit atomicity, and pagination before any deployment.

## Approval decisions required

- Which legal/operational entity owns the central intake queue?
- Which named staff role or capability can view unassigned reports?
- Which authority may assign a report to an organization, and across which
  geographic/organizational boundaries?
- What review, escalation, audit-retention, and abuse-response requirements
  apply?

## Implementation boundary

This proposal does not create a new incident collection, change existing
incident ownership, add a privileged role, expose unassigned reports, weaken
Firestore rules, or deploy any resource. Until the decisions above are
approved, citizen SOS incidents remain unassigned and unavailable to
organization/station feeds.
