# FireBuddy release handoff

## Available information site

The standalone public information page is at https://firebuddy-india-information.lovable.app/. It provides general guidance and a link to call 112 in India. It does not receive SOS alerts or dispatch responders.

## Dashboard handoff

The dashboard and public landing page are in the FireBuddy GitHub repository. The staging checklist records the hosted walkthrough. The dashboard supports links such as `/dashboard?view=incidents` and `/dashboard?view=notifications`. Incident search and severity filters apply to the records currently loaded in the feed.

## Build and handoff

From the repository directory, install the dependencies with `npm ci`, then run `npm run build`. The generated static site is in `dist/`. Run `npx tsc --noEmit -p tsconfig.app.json` to check the application types. The production build may report large chunks and an outdated browser compatibility database.

Give the release owner the build version or commit, the generated build, the intended hosting URL and the staging acceptance record. The hosting owner publishes the build to the designated site and confirms that direct links to `/dashboard` and `/public` load. Record the actual URL and version after publication.

## Interface walkthrough

1. Open the dashboard on desktop and a phone. Check the navigation menu, panel search and readable connection messages.
2. Open an incident, choose Open map, and confirm the incident is easy to find in the location list. Return to the incident from the map.
3. In Incident Logs, apply filters and export both text and CSV. Exports contain all matching loaded records, including records on other pages. The feed currently loads up to 50 records.
4. In the staff panel, confirm the existing account list is understandable using designated staging accounts. Staff-panel interface changes remain pending review.
5. Open `/public?lang=hi` and `/public?lang=te`. Check the language selector, share link, print layout and the 112 dialer link.
6. Record observations and outstanding issues in the staging acceptance record. Keep personal emergency details out of issue reports.

The standalone Lovable information site is maintained separately. Changes to the repository public page require a new dashboard deployment to appear at its hosted URL.

## Release record

Complete this record when the hosted staging version is available.

| Field | Result |
| --- | --- |
| Release owner and date | Pending |
| Hosted URL and version | Pending |
| Desktop and phone walkthrough | Pending |
| Incident search and navigation | Pending |
| Provider availability and visible errors | Pending |
| Staff walkthrough using designated test records | Pending |
| SOS receipt by the designated staging team | Pending |
| Support contact and coverage hours | Pending |
| Release decision and approver | Pending |

Record observed results and any issues in the team’s normal tracking system. Avoid putting personal emergency details in issue reports.

## Operational handoff

Name an owner for support, a backup and the hours each can cover. Agree how reports are received, acknowledged and escalated, and who makes the decision to pause the service. Record the emergency-service partner’s confirmation and the outcome of a supervised delivery exercise before describing FireBuddy as a dispatch service. Until then, direct people in India to 112 for immediate assistance.
