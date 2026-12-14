# Canonical staff capability extension — approval boundary

## Canonical source reused

Staff identity is authenticated by the existing Firebase Auth verification path. The UID is then used by `resolveCanonicalStaffMembership` and `FirebaseAdminStaffMembershipRepository` to query the Admin-SDK `staff` collection group with a bounded two-document lookup. The resolver rejects zero, multiple, malformed, or path/document-mismatched memberships. The canonical document path is `organizations/{organizationId}/staff/{uid}`; the document's organization ID must match its path.

The existing canonical membership remains the sole source for role, organization ID, station IDs, status, and now capability grants. No second membership collection or resolver was added.

## Capability data model

The optional `capabilities` field is an array of exact grant records:

```ts
{
  capability:
    | 'citizen_sos_intake_view'
    | 'citizen_sos_verify'
    | 'citizen_sos_classify'
    | 'citizen_sos_assign'
    | 'citizen_sos_reassign';
  organizationId: string;
}
```

The field is optional for backward compatibility; absence is normalized to an empty array. A grant is valid only when it is a known capability, has exactly the supported fields, and its organization ID equals the canonical membership organization ID. Duplicate capabilities, unknown names, malformed entries and cross-organization grants reject the entire membership document. Station IDs and existing roles do not imply any new capability.

Existing operational command role checks remain unchanged. Capability parsing does not alter or expand the existing viewer/responder/dispatcher/admin role permissions.

## Granting authority: not established

Repository inspection found no approved trusted staff-administration or capability-granting service. No public callable, staff self-service path, default admin grant, or grant mutation method has been added. This branch only parses and enforces grants that may later be provisioned through an approved trusted authority. No real membership documents were modified and no grants were assigned.

Before any grant workflow is built, department owners must formally approve:
1. The authority and accountable role allowed to grant, revoke and audit each capability.
2. The dual-control or separation-of-duties requirements, if any.
3. Required reason, ticket/reference, expiry and review metadata.
4. Whether capability administration itself requires a separate organization-scoped authority.
5. The migration and rollback process for legacy membership documents.

## Incident ownership remains unchanged

Citizen SOS intake continues to persist `organizationId: null`, `stationId: null`, and `routingStatus: 'unassigned'`. This work does not infer department ownership from GPS, proximity or station lookup. No unassigned incident is exposed or routed.

## Activation boundary

The department-intake policy helper remains disconnected from callable exports and queue reads. This commit does not create a queue, new incident collection, department/station membership, browser read path, deployment, or dispatch integration. Firestore rules remain unchanged and fail-closed.
