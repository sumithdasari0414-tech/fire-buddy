# FireBuddy owner and fire department handoff

The repository contains a staging dashboard and a separate public guide. The public guide provides general information and a 112 call link. It does not contact emergency services. The dashboard must not be offered as a dispatch service until the responsible organizations confirm delivery and coverage.

## Owner checklist

| Task | Evidence to record | State |
| --- | --- | --- |
| Publish the updated public guide in the intended Lovable project | Public URL, version, date | Pending |
| Publish the intended dashboard build | Staging URL and commit or build identifier | Pending |
| Confirm Firebase and Supabase integrations in the intended environment | Provider owner, observed availability and outstanding errors | Pending |
| Confirm staff can use the designated staging interface | Staging walkthrough date and owner | Pending |
| Review the 13 language versions with native speakers | Reviewer, language, approved version and corrections | Pending |
| Walk through the hosted guide and dashboard on a phone and desktop | Device, URL, date and observations | Pending |
| Check map references for the cities selected for release | Cities checked and observed map availability | Pending |
| Review archive browsing and report exports using designated staging records | Records loaded, export result and any limits | Pending |
| Assign support ownership and backup | Names or team contacts, hours and escalation owner | Pending |

The standalone `public/firebuddy-guide.html` can be opened locally. It needs hosting for a shareable public URL. OpenStreetMap loads only when requested or when its external link is opened.

## Fire department and operations checklist

Record the agreement with the responsible organization before any public dispatch launch.

| Decision | Evidence to record | State |
| --- | --- | --- |
| Identify the participating organization and authorized contact | Organization, contact role and approval date | Pending |
| Agree on cities, hours and service boundaries | Written coverage agreement | Pending |
| Agree on how a staging alert is received and acknowledged | Designated staging team and agreed process | Pending |
| Confirm a supervised staging alert reaches the designated recipient | Time, staging reference and observed receipt | Pending |
| Agree on what happens when delivery or coverage is unavailable | Responsible team and agreed fallback | Pending |
| Decide whether the service may be offered publicly | Named decision owner, date and decision | Pending |

Use designated test records. Keep personal emergency details out of this document and ordinary issue reports. Do not send a real emergency alert as a test. For an immediate emergency in India, use 112.

## Reporting limits

The live incident feed is limited to 50 records. Incident history can open a separate, paginated archive snapshot. Filters and exports include only the pages loaded in that session. Archive pages are ordered by document ID, then displayed in the selected timestamp order. Load every page before treating an export as a complete snapshot. New or changed records may not appear in an existing snapshot.

## Release decision

Record the hosted version, outstanding issues, the operational owner and the decision. Keep dispatch unavailable if delivery, coverage or ownership is unconfirmed.
