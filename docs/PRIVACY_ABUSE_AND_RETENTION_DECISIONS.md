# FireBuddy privacy, retention and abuse-control decision pack

**Status: DRAFT — requires owner, privacy/legal and security approval.**
This document proposes decisions for review. It does not set production retention, collect additional personal data, enable rate limiting or authorize a live workflow.

## 1. Data classes to approve

| Class | Examples | Proposed handling |
|---|---|---|
| Public directory | Approved station name and public-facing metadata | Publish only fields explicitly approved for public release |
| Operational metadata | Incident IDs, status, organization/station scope, versions | Restrict to authorized operational roles; minimize projections |
| Personal/contact data | Caller identity, phone, email, exact address, precise coordinates | Need-to-know access; never include in ordinary logs or broad dashboards |
| Security/audit data | Actor UID, action, request ID, authorization outcome | Restrict to security/oversight roles; tamper-resistant storage and access logging |
| Abuse-prevention signals | Pseudonymous account key, throttling counters, coarse event windows | Collect only after purpose, keying, access and deletion are approved |
| Secrets/credentials | API keys, tokens, signing material | Never store in application logs or client-readable documents; rotate on exposure |

## 2. Retention schedule — decisions required

No numeric retention period is selected here. The accountable owner and qualified privacy/legal reviewer must set a duration and legal basis for each category.

For each category, approve:
- operational purpose and lawful basis;
- retention start event and maximum retention duration;
- whether legal hold or incident investigation can pause deletion;
- deletion method and backup expiry behavior;
- authorized roles and access audit;
- whether the data can be anonymized or aggregated earlier.

Required rows for approval:
1. Citizen incident reports and attached location data.
2. Dispatch lifecycle and responder assignment records.
3. Immutable security/audit events.
4. Application and infrastructure logs.
5. Duplicate-candidate review notes.
6. Abuse-prevention counters and security telemetry.
7. Backups, exports and disaster-recovery snapshots.

**Release gate:** no retention/deletion job should be enabled until the schedule is approved and deletion behavior is tested against synthetic data and backup copies.

## 3. Abuse-control proposal — not activated

### Proposed first layer
- Apply bounded payload validation before any database read. The code now caps serialized request size, nesting, nodes, object keys, arrays and string length for all callable endpoints.
- Keep citizen intake behind the exact-string default-off feature flag.
- Use per-account quotas only after the owner approves an abuse-prevention purpose and retention period.
- Do not persist raw IP addresses by default. Any network-level throttling should be performed at an approved edge layer with a reviewed retention configuration.
- Do not expose whether an account, report ID or internal incident exists through differentiated error details.
- Alert on unusual volume using aggregate counters, not report narrative or exact location.

### Decision needed before implementation
The owner/privacy reviewer must select:
- per-account quota and time window;
- whether network-based throttling is necessary;
- pseudonymous key generation and rotation;
- counter retention and deletion;
- handling for shared devices, public kiosks and accessibility needs;
- false-positive review and appeal process.

No production rate-limit store or IP collection is introduced by this PR.

## 4. Dispatch policy decision template

Before dispatch lifecycle implementation, approve:
- who may create a dispatch;
- whether requester and approver must be different people;
- who may approve, reject, cancel and reopen;
- allowed incident states and station/org ownership checks;
- responder acceptance, en-route, arrival and completion evidence;
- vehicle availability and concurrent assignment conflict handling;
- required reason codes, audit fields and retention;
- offline and degraded-mode procedures;
- escalation when no authorized dispatcher is available.

AI-generated recommendations must remain advisory. They must not assign ownership, select a responding unit or authorize a dispatch.

## 5. Hosting and recovery decision template

- Create a separate Firebase staging project with synthetic-only data and independent billing/security settings.
- Do not use production project `fire-buddy-f33c5` for staging tests.
- Obtain authorized Supabase project access before inspecting or changing its configuration.
- Document backup frequency, encryption, access, retention, recovery objectives and restoration authority.
- Run restore drills only in isolated staging, with synthetic data and a recorded evidence pack.
- Do not claim disaster recovery verified until a successful restore is independently witnessed and recorded.

## 6. Required approvals

| Decision | Required approver |
|---|---|
| Data classification and retention | Accountable owner + qualified privacy/legal reviewer |
| Abuse-prevention keying and quotas | Accountable owner + privacy/security reviewer |
| Dispatch authority and lifecycle | Accountable emergency-response policy owner |
| Firebase staging and billing | Project owner |
| Supabase project access | Supabase organization/project owner |
| Backup/restore plan | Infrastructure owner + independent witness |
| Operational readiness | Independent application-security and emergency-response reviewers |

Until those approvals exist, related features remain disabled or unverified.
