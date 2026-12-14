# Firebase and public-demo boundaries

**Purpose:** document the Firebase-side controls that keep the current FireBuddy build non-operational.

## Runtime configuration

- Firebase web configuration is accepted only when the environment explicitly opts into the isolated staging mode.
- Missing, partial, placeholder, or non-opted-in values resolve to the local demo project identifier and `configured: false`.
- A public demo build must not contain a production Firebase project identifier or API key.
- Firebase web API keys are public client configuration, not privileged credentials. They must still be restricted appropriately in the provider console.

## Client read and authentication boundaries

- Incident and incident-source collection reads fail immediately when Firebase is not explicitly configured.
- Source reads require a non-empty incident ID and apply a finite query limit to both supported field-name variants.
- Personal-contact anonymous authentication is not started when Firebase is not configured.
- Personal-contact subscriptions require a non-empty owner UID and do not open a Firestore listener when Firebase is unavailable.
- Dispatch, vehicle, audit, and other protected feeds must expose generic unavailable states and never fall back to browser-persisted incident or location records.
- Firestore rules on the Phase 1 branch deny all browser reads and writes. This intentionally prevents the browser from accessing operational records until a server-owned record/station authorization model has been independently reviewed.

## Operational actions

- Client-side incident lifecycle, dispatch, vehicle/GPS, station-alert, emergency-service-cache, and personal-contact mutations remain blocked by the non-operational write guard.
- Client-side audit creation remains unavailable; audit events must be created by a trusted server after authenticating the actor and validating the event.
- The SOS trigger component is a non-interactive disabled notice; no timer, confirmation, geolocation, notification, or simulated dispatch runs.
- A shared coordinate-verification guard requires an explicit verified flag and valid latitude/longitude ranges before an incident location is displayed, mapped, routed, or used for station proximity.
- Dashboard rendering no longer invokes automatic nearest-station assignment/alert creation.
- SOS activation, caller tracking, responder mobilization, and external dispatch are not connected or enabled.
- A UI confirmation, timer, simulated detector, map marker, or generated value is not evidence that an emergency service has been contacted or that a real-world event has been detected.

## User-interface truthfulness

- Dashboard headline and metrics identify themselves as demo/sample data.
- The dashboard does not claim that all systems are operational, that monitoring is active, or that GPS units are reporting.
- Fire-detection metrics are synthetic values, not sensor readings or AI assessments; the demo does not generate evacuation or responder-deployment recommendations.
- Notification-center entries are illustrative only; no delivery status is claimed and no external notification is sent.
- Map overlays and metrics are labelled as previews/sample data rather than live operational telemetry.
- Location details withhold unverified coordinates and map actions; the communication panel explicitly states that no notifications or calls were sent.
- An unconfigured Firebase backend is identified as intentionally unconfigured; the UI does not offer a meaningless retry action.
- Sample incidents, units, alerts, and map markers are not verified operational records.
- The top-level demo notice remains visible and explicitly states that the app is not for emergency use.

## Verification

- Unit coverage in `src/test/firebaseReadFailClosed.test.ts` verifies that unconfigured Firebase does not start anonymous authentication, contact listeners, or incident reads.
- Browser coverage in `e2e/demo-safety.spec.ts` verifies that the overview does not show operational/live claims or an SOS activation control.
- The most recent completed browser run before these latest Firebase/UI changes passed 16 desktop/mobile checks. The updated assertions and Firebase guard tests still require a fresh exact-head CI run.
- No hosted Firebase settings, rules, data, credentials, or billing configuration were changed by these repository edits.

## Explicit non-goals

This document does not certify FireBuddy for emergency response, public safety operations, dispatch, caller intake, location tracking, or responder coordination. Enabling those functions requires an independently reviewed server-side architecture, verified authorization and ownership rules, privacy review, isolated staging, real-device testing, disaster-recovery evidence, and explicit operational approval.

- The public dashboard does not mount the NASA FIRMS ingestion status bar, schedule ingestion polling, or expose a manual sync action. Provider ingestion is not part of the public demo.
- Google Maps may render a base-map preview, but the public map does not request live route calculations or display operational dispatch routes.

- Device GPS sharing is disabled: the demo does not request browser geolocation or write device coordinates to vehicle records.
- The call-handling panel does not simulate incoming emergency calls, caller identities, or location traces. No phone service or call intake is connected.
- The emergency chat is disabled because its canned responses are not qualified, contextual, or validated emergency advice.
- Safety information is limited to general reminders. The demo does not claim to know building-specific exits, floor plans, hazards, or emergency-service availability.
