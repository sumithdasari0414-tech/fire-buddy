# Privacy-minimized structured operational logging

Added a typed logging boundary that emits only allowlisted scalar metadata: event name, request ID, action, resource type, outcome, bounded duration, dependency name and normalized error code.

It rejects malformed/free-text identifiers and does not accept caller phone, email, precise location, narrative, credentials, token, or arbitrary payload fields. Tests verify allowlisting and rejection.

This is a logging adapter contract only. It is not yet connected to a hosted logging provider, Cloud Logging dashboards, alert routing or retention policy. Integration must occur in trusted backend services and be reviewed for privacy and retention before production use.
