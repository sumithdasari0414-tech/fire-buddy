# FireBuddy demo-mode limitations

The current caller-handling and fire-detection panels are demonstrations only.

## Not connected to real systems

- The toll-free line is not provisioned or connected to telephony.
- Incoming callers, names, phone values, call timestamps, addresses and coordinates are synthetic.
- No caller identity is received, no phone number is looked up, and no GPS or cell-tower trace is performed.
- No fire camera, CCTV feed, sensor network or live AI detection provider is connected by the demo panel.
- Synthetic fire signals are not passed to the operational incident callback, so the simulation cannot create real incident records.
- No emergency services, fire station, ambulance, police service, CAD system or responder is contacted.
- No dispatch, acknowledgement, notification or incident report is created by the demo simulation.

## Required before real operational use

A production implementation requires provider contracts and credentials, verified caller/staff identity, explicit authorization, server-side event processing, reliable audit logs, delivery receipts, retries and idempotency, privacy controls, operational monitoring, and tested escalation/fallback procedures. It must be validated in an isolated staging environment using synthetic data before any controlled production pilot.

Do not remove the demo labels or present simulated states as live monitoring, real calls, traced locations, or completed dispatches. If someone faces a real emergency, they must contact their local emergency service directly; this demo does not do that for them.


## Dashboard and SOS truthfulness

- The overview labels incidents, units, alerts and map markers as sample/demo data. It does not claim that monitoring is active, that all systems are operational, or that responder GPS units are reporting.
- The map is a preview; it is not presented as a live operational map.
- SOS activation is disabled. The reusable SOS component is a non-interactive notice with no countdown, confirmation, geolocation, notification, or simulated responder dispatch.
- The dashboard does not automatically create nearest-station alerts or assignments.
- An unconfigured Firebase backend is described as intentionally unconfigured; the interface does not imply that it is retrying a connection.

## Location and communication provenance

- Incident locations are shown, mapped, routed, or used for station proximity only when the record explicitly marks coordinates verified and both coordinates are within valid geographic ranges.
- Unverified addresses and coordinates are withheld from incident detail, history, map markers, and station-routing views.
- The location panel does not display fabricated SMS, radio, email, WhatsApp, telephone, or responder delivery receipts. It explicitly states that no emergency communication has been sent.

- Fire-detection metrics are randomly generated demonstration values, not sensor readings or an AI fire-risk assessment. The panel does not issue evacuation or responder-deployment recommendations.
- Notification-center messages are illustrative; the interface does not send radio, SMS, email, WhatsApp, telephone, station, or responder notifications.

- The public dashboard does not automatically ingest NASA FIRMS detections or expose a manual provider-sync control.
- The map and station panels do not request live route calculations or display operational ETAs.
- Incident-history and overview cards withhold street-level location details unless coordinates have explicit verified provenance.

- Device GPS sharing is disabled: the demo does not request browser geolocation or write device coordinates to vehicle records.
- The call-handling panel does not simulate incoming emergency calls, caller identities, or location traces. No phone service or call intake is connected.
- The emergency chat is disabled because its canned responses are not qualified, contextual, or validated emergency advice.
- Safety information is limited to general reminders. The demo does not claim to know building-specific exits, floor plans, hazards, or emergency-service availability.
