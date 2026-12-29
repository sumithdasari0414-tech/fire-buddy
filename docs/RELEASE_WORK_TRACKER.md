# FireBuddy release work tracker

Checked items indicate code or documentation implemented in the branch. They do not imply hosted acceptance. The last ten items require a deployment or an operating team.

## Latest dashboard improvements

- [x] Search dashboard panels from the header or with Ctrl/Command + K.
- [x] Paginate incident history while exporting all matching loaded records.
- [x] Paginate the incident list and reset its filters.
- [x] Explain when a linked incident is unavailable in the current feed.
- [x] Display valid coordinate directions and show unavailable coordinates explicitly.

The incident feed currently loads up to 50 records. History exports cover the loaded, filtered records only.

## Navigation and maps

1. [x] Restore the dashboard at the root route.
2. [x] Keep public guidance at `/public`.
3. [x] Link the dashboard to public guidance.
4. [x] Preserve dashboard views in the URL.
5. [x] Preserve selected incidents in the URL.
6. [x] Preserve the map city in the URL.
7. [x] Provide a street reference map.
8. [x] Provide an incident plot alongside the street map.
9. [x] Omit invalid coordinates from incident plots.
10. [x] Search the incident location list.

## Incident views

11. [x] Search incidents by ID, location or description.
12. [x] Filter incidents by severity.
13. [x] Search incident history.
14. [x] Filter history by severity.
15. [x] Filter history by status.
16. [x] Sort history by date.
17. [x] Reset history filters.
18. [x] Export the filtered history report.
19. [x] Open an incident from history.
20. [x] Show when location coordinates are unavailable.

## Overview and updates

21. [x] Link overview incident counts to the incident list.
22. [x] Link fleet counts to the fleet view.
23. [x] Link unread counts to incident updates.
24. [x] Exclude resolved incidents from priority cards.
25. [x] Remove unsupported spread estimates from priority cards.
26. [x] Filter updates by read state.
27. [x] Mark an update read.
28. [x] Mark all updates read.
29. [x] Open an incident from an update.
30. [x] Show cached or unavailable feed states.

## Guidance and demonstrations

31. [x] Provide public guidance in English.
32. [x] Provide public guidance in Hindi.
33. [x] Provide public guidance in Telugu.
34. [x] Link the India emergency number to the phone dialer.
35. [x] Link to the official emergency information source.
36. [x] Offer a share link for the guide.
37. [x] Offer a printable guide.
38. [x] Label fire detection as a simulation.
39. [x] Label caller and phone line demonstrations.
40. [x] Provide chat fallback guidance and conversation clearing.

## Hosted acceptance and operations

41. [ ] Publish the current dashboard build to the intended hosting site.
42. [ ] Confirm the hosted dashboard opens on desktop.
43. [ ] Confirm the hosted dashboard opens on a phone.
44. [ ] Confirm provider panels show current data or clear unavailable states.
45. [ ] Confirm staff can open the designated staging views.
46. [ ] Exercise SOS receipt with the designated staging team.
47. [ ] Record the emergency-service partner's agreed response process.
48. [ ] Assign a support owner and backup with coverage hours.
49. [ ] Record the release decision and observed results.
50. [ ] Confirm the operating team is ready before offering dispatch to the public.
