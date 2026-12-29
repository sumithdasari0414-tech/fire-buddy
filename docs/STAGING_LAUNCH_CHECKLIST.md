# FireBuddy staging launch checklist

## Release scope

Staging is for a supervised demonstration using test data. FireBuddy records SOS alerts for its staff interface. It does not contact emergency services or guarantee a response. For an emergency, users must contact local emergency services directly.

## Completed in the application

- Dashboard navigation includes a mobile menu and labels for assistive technology.
- Dashboard panels load on demand and show a recovery message if a panel fails.
- Incident updates appear in the notification center, with read status for the current browser session.
- SOS confirmation explains the limits of the service.
- The production build and TypeScript compilation completed successfully on the development machine.

## Before a staging demonstration

| Item | Owner | Current state |
| --- | --- | --- |
| Publish the current build to the existing Firebase Hosting site | Project administrator | Pending deployment access |
| Confirm the staging backend services and staff account are available | Backend administrator | Partially configured |
| Confirm map, satellite, translation and assistant providers are available or show an unavailable state | Integration owner | Pending provider access |
| Run the user walkthrough below on the hosted URL | Release owner | Pending hosted build |
| Record the release URL, date and results | Release owner | Pending |

## Hosted walkthrough

1. Open the hosted URL on desktop and a narrow mobile screen. Open the menu, switch panels and change the city and language.
2. Open the incident overview and notification center. Confirm the feed state is visible, mark an update read and confirm the overview count changes.
3. With a designated staging account, open the staff views and confirm the expected test records appear.
4. Submit a clearly identified staging SOS with location allowed, then repeat with location denied when the previous test alert is closed. Confirm the staff view receives the records and the interface explains that emergency services are not contacted.
5. Check provider panels and note unavailable integrations. Confirm the interface does not claim a real dispatch occurred.
6. Record each result, device, release version and any issue. Stop the demonstration if an SOS is presented as a real dispatch.

## Release and support

The release owner records the deployed version and the previous hosting release so the administrator can restore it if the demonstration fails. Assign a support contact before sharing the staging URL. Collect the time, page and a description of a problem without requesting personal emergency details.

Public use requires a separate decision after hosted acceptance, provider agreements and an operating team are in place. Real emergency dispatch requires an authorized emergency-service partner and an agreed response process.

