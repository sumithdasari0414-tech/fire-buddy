# Firebase Functions structured operational logging

The duplicate-review callables now emit sanitized structured operational events through the Firebase Functions logger. In a deployed Firebase project, these logs are available through the platform logging pipeline.

Allowed fields are limited to event name, generated request ID, action, resource type, outcome, bounded duration, dependency and normalized error code. The logger receives no caller identity, contact details, incident narrative, precise location, review reason, token or raw request body.

Logging failures are deliberately swallowed so observability cannot alter authentication, authorization or transaction outcomes.

## Instrumented events

- `queue.list`: success or generic queue failure.
- `candidate.create`: success or generic command rejection.
- `candidate.review`: success or generic command rejection.
- Feature-gate denial: normalized `FEATURE_DISABLED` outcome.

## Not configured by this change

No Cloud Logging dashboard, log-based metric, alert policy, notification channel, retention policy or on-call routing is created. Those require project-owner configuration and a privacy/security review. No production deployment was performed.
