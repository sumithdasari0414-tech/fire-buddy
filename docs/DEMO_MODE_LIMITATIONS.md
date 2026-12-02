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
