# FireBuddy staging monitoring and alerting runbook

**Status:** Design only. No Cloud Logging dashboard, metric, alert policy, notification channel, retention setting or on-call route is configured or verified by this document.

## 1. Scope and safety boundary

This runbook describes a future owner-authorized staging setup. It does not authorize production monitoring changes or real emergency operations. FireBuddy remains a non-operational demo. Alerts described here are engineering/service-health alerts only; they must never trigger dispatch, SOS, evacuation, responder mobilization, or public emergency notifications.

## 2. Monitoring principles

- Distinguish an actual authenticated backend probe from simulated/demo status and from configuration presence.
- A missing, stale, unauthorized or failed probe is unknown or unavailable, never healthy.
- Emit only allowlisted operational metadata. Never log tokens, service-account material, user IDs, organization/station IDs unless an approved security case requires a separately protected audit record, contact details, exact personal location, incident narratives, review reasons or raw request bodies.
- Monitoring failure must not change authorization, transaction, or user-facing emergency behavior.
- Alert destinations must be owner-approved, access-controlled and tested with synthetic events.
- Use bounded cardinality labels; do not put arbitrary user-supplied values into metric labels.
- Alert thresholds and service-level objectives must be approved from measured staging behavior, not invented in code.

## 3. Signal inventory

| Signal | Proposed source | Safe interpretation | Configuration status |
|---|---|---|---|
| Callable success/failure | Structured Functions logs | Engineering request outcome only | Duplicate-review callables instrumented in source; hosted metrics not configured |
| Callable latency | Bounded duration field | Performance signal, not safety signal | Logged in source; no metric configured |
| Authorization denials | Normalized error category | Security signal; investigate patterns | No alert configured |
| Dependency failures | Sanitized dependency + error code | Backend dependency unavailable | No alert configured |
| Function deployment/runtime errors | Cloud platform logs | Service operation | No dashboard/alert configured |
| Firestore availability/latency | Provider telemetry and synthetic staging probe | Provider health only | Not configured |
| Restore age/backup result | Owner-controlled backup metadata | Recovery readiness | No backup schedule or signal verified |
| Data freshness/provenance | Backend source timestamp and validation | Unknown/stale data must remain unavailable | Application contract exists; no hosted SLO configured |

## 4. Proposed alert classes

Exact thresholds, windows, evaluation frequency, and notification destinations require owner approval.

1. Availability: sustained failure of a synthetic authenticated staging probe.
2. Latency: sustained breach of an approved staging latency objective.
3. Authorization anomaly: unexpected rise in normalized authorization denials; alert must not include user identifiers or request payloads.
4. Dependency degradation: repeated sanitized provider/dependency failures.
5. Recovery control: missed backup completion, failed backup integrity check, or overdue restore exercise once a provider-supported backup mechanism exists.
6. Telemetry pipeline: monitoring ingestion failure or missing expected heartbeat.
7. Security: platform-detected suspicious administrative/configuration changes, routed through the approved security owner.

No alert class is a fire-detection signal or an emergency dispatch instruction.

## 5. Staging implementation sequence

1. Obtain written approval for the exact staging project and named operators.
2. Confirm project identity and environment isolation.
3. Review the structured logging schema and privacy allowlist.
4. Define measured baseline windows and owner-approved thresholds.
5. Configure dashboards and metrics with bounded labels.
6. Create alert policies with an explicit owner and escalation path.
7. Use a synthetic event to test delivery to a non-emergency test destination.
8. Verify acknowledgement, deduplication, resolution and suppression behavior.
9. Inspect delivered payloads for secret and personal-data leakage.
10. Record configuration revision, test evidence, reviewer and rollback procedure.

## 6. Alert delivery acceptance

A staging alert is accepted only when:
- Its triggering signal is reproducible and documented.
- Its metric/query and threshold are reviewed.
- Its notification reaches the intended test destination.
- A named recipient acknowledges it within the agreed test window.
- Duplicate notifications are bounded and resolution is observable.
- Payload contains only approved metadata and no sensitive request data.
- The alert cannot call or activate any emergency-response workflow.
- The test and cleanup are recorded.

## 7. Operational ownership and retention

The owner must identify dashboard owners, alert policy owners, recipient groups, escalation coverage, change approval, log retention, access review cadence and incident-response procedure. Do not assume platform defaults satisfy organizational or legal retention requirements.

## 8. Current state and non-claims

The source logger currently instruments the duplicate-review queue/create/review callables and writes privacy-minimized structured records to the Firebase Functions logging boundary. This does not prove that a deployed project is emitting those records. No Cloud Logging dashboard, log-based metric, alert policy, notification channel, retention policy or on-call routing is configured or tested by this repository change. No hosted health probe or provider-side alert delivery has been verified.
