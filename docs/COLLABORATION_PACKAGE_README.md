# FireBuddy collaboration package

## Meeting materials

- Open FIRE_DEPARTMENT_COLLABORATION_BRIEF.html in a browser. Print it to PDF or use the meeting record to download notes locally.
- Open firebuddy-guide.html for the standalone public information guide. The guide is general information and does not dispatch responders.
- The dashboard production build is generated from the repository with `npm ci` and `npm run build`. The output is in `dist/`. A build archive can be shared alongside this brief.

## Demonstration

1. Introduce the prototype using the suggested introduction in the brief.
2. Show the public guide, language selector, 112 link and city map.
3. Open the dashboard and show the map controls and incident history using designated sample data.
4. Explain that hosted provider availability, emergency delivery and responder coverage remain unconfirmed.
5. Record the department's proposed scope, owner, next action and decision in the meeting record.

## Local verification

From the repository root run `npm run build`, `npx tsc --noEmit -p tsconfig.app.json` and `npx vitest run src/test/dashboardTranslations.test.ts`.

With Chrome installed, run `node scripts/local-walkthrough.mjs` after building. This checks local public guide and map controls at desktop and phone widths with external requests unavailable. Set `BROWSER_CHANNEL` to `msedge` if using Microsoft Edge. The walkthrough does not confirm hosted services or delivery.

## Before any pilot

The owner and department need to agree on the staging environment, receiving team, coverage, test procedure and pause decision. Use fictional records for a supervised exercise. Record actual results and outstanding issues in the collaboration brief. Keep public dispatch unavailable until the responsible organization has confirmed delivery, coverage and operational ownership.

The existing Lovable information site may differ from this package. Publishing and hosted acceptance remain pending.
