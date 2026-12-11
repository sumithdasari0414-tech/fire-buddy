# Phase 1 — Security remediation and development foundation

**Status: IN PROGRESS — repository changes only.**  
**Scope:** non-operational demonstration using synthetic data.  
**No hosted Firebase/Supabase settings, secrets, billing, deployments, or production data were changed.

## Implemented in this change set

### 1. Firestore client write boundary
- Deny all client writes to incidents, dispatches, vehicles, station alerts, emergency-service cache, stations, sources, audit logs, and emergency contacts.
- Keep SOS and unknown collections denied by default.
- Retain read access only for verified, non-anonymous staff claims on demo collections; audit reads are limited to dispatcher/admin claims.
- This rule is intentionally stricter than the previous role-based write rules. Client-side guards are not an authorization boundary.
- Keep the same policy in `firestore.rules` and `firestore.rules.proposed`.

### 2. Audit integrity boundary
- Firestore rules now deny every client write to `auditLogs`, preventing a modified browser client from forging actor identity, timestamps, event details, or duplicate events.
- A trusted server-side audit writer must be implemented and tested before any future operational workflow can be considered. No such workflow is enabled by this change.

### 3. Negative authorization tests
- Replaced the previous emulator expectations that allowed responders/dispatchers/admins to write operational records.
- Added explicit denial cases for incident creation and lifecycle mutation, dispatch approval, station registry writes, vehicle telemetry, alerts, emergency-service cache, forged audit events, emergency contacts, anonymous writes, and SOS access.
- Retained positive read tests for verified staff and negative read tests for anonymous, unverified, and unroled accounts.

## Required verification
The Firestore emulator workflow must pass on the exact commit containing these changes. A local/emulator test result is not evidence that the hosted Firebase rules have been deployed.

## Remaining Phase 1 work

- Replace client audit writes with an explicit server-only audit API and make role changes/audit events failure-safe and idempotent.
- Review and harden every Supabase Edge Function and Firebase Admin operation, including role-update partial failures, replay/idempotency and provider-specific input contracts.
- Add direct API authorization tests for every function and cross-user/role read isolation tests.
- Confirm the Supabase project reference and environment mapping with the owner; do not infer staging from naming or URL format.
- Add required GitHub branch protection and review gates after confirming the owner’s intended reviewer/maintainer model.
- Reconcile repository rules with the owner-reported deployed Firebase deny-all rules. Hosted state remains unverified and unchanged.
- Complete dependency, secrets/history, privacy, logging and configuration reviews on the exact accepted SHA.

## Safety and deployment conditions

- Do not deploy these repository rules automatically.
- Do not merge or deploy until exact-head checks pass and the owner reviews the diff.
- Keep live SOS, dispatch mutation, responder tracking, caller identity/location, emergency notifications, and real-person data disabled.
- Any future server-side write service requires isolated staging, synthetic fixtures, independent security/privacy review, and separate explicit authorization.

### 4. Staff role-change audit ordering
- The Firebase role-management function now appends a server-side audit intent before changing a user's custom claims.
- First-admin bootstrap follows the same intent-before-privilege-change order.
- A separate completion event is appended after claims are changed and refresh tokens are revoked. A missing completion event leaves a durable intent record for operator reconciliation.
- This reduces unaudited privilege-change risk but does not make Firebase Auth and Firestore a single atomic transaction. The operator must reconcile any incomplete intent before retrying.
