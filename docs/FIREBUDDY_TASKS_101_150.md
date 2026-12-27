# FireBuddy — engineering tasks 101–150

**Batch:** feature completion and read-only operational data foundation.
**Branch:** `chatgpt/tasks101-150-readonly-feed`.
**Base:** PR #46 feature-completion branch, commit `44b15643523ac064d83a543a79ad89fc693832c0`.
**Scope:** repository implementation, contracts, tests and documentation. No hosted deployment or live emergency activation.

**Status definitions:** DONE means implementation exists and exact-head automated checks pass. IN PROGRESS means implementation exists but verification is pending. BLOCKED means a required owner decision, separate environment, provider access or independent human action is unavailable. NOT STARTED means no implementation evidence exists.

## A. Trusted paginated incident feed

101. **DONE** — Add a Firebase Admin incident-feed repository. Acceptance: no browser Firestore access and no caller-supplied scope.
102. **DONE** — Derive organization and station scope from verified canonical staff membership. Acceptance: membership is active and UID-bound; no request-body scope.
103. **DONE** — Constrain all feed reads by canonical organization. Acceptance: cross-organization records never enter the result.
104. **DONE** — Constrain non-admin feeds to canonical station membership. Acceptance: caller cannot widen station scope.
105. **DONE** — Exclude null-organization/unassigned SOS records from operational queues. Acceptance: unassigned intake remains outside station feeds.
106. **DONE** — Add bounded cursor pagination. Acceptance: page size 1–50 and cursor anchor is revalidated against the same scope.
107. **DONE** — Return an allowlisted privacy-minimized incident projection. Acceptance: no exact coordinates, address, caller/contact data, narrative or raw ownership fields.
108. **DONE** — Add synthetic tests for tenant isolation, station isolation, unassigned exclusion, cursor misuse and page bounds. Acceptance: negative cases deny or omit records.
109. **DONE** — Add Firestore composite indexes for organization/station-scoped feed queries. Acceptance: index definitions match query filters and ordering.
110. **DONE** — Add strict browser callable response parsing. Acceptance: malformed or unexpected fields fail closed.
111. **DONE** — Add authenticated client callable wrapper. Acceptance: Firebase Auth/App Check callable only; no direct Firestore fallback.
112. **DONE** — Add a dedicated typed incident-feed hook. Acceptance: loading, empty, stale, unavailable and pagination states are explicit.
113. **DONE** — Add a read-only dashboard incident list using the minimal DTO. Acceptance: no dispatch, assignment or mutation controls.
114. **DONE** — Add cursor pagination UI. Acceptance: duplicate/reordered pages are prevented and reset on identity/scope change.
115. **DONE** — Add feed freshness and provenance labels. Acceptance: no "live" label without verified backend freshness.
116. **DONE** — Add route-level staff authentication and authorization states. Acceptance: unauthorized users see no cached operational records.

## B. Station and vehicle read projections

117. **DONE** — Add bounded station directory pagination from canonical organization scope.
118. **DONE** — Add station DTO parser and privacy allowlist tests.
119. **DONE** — Add bounded vehicle directory pagination from canonical station scope.
120. **DONE** — Add vehicle DTO parser and tests excluding live coordinates, crew and routes.
121. **DONE** — Add a reusable authorized-directory UI state shell with tested loading, empty, stale, available and error presentations.
122. **DONE** — Add Firestore index and query-contract tests for station/vehicle feeds.
123. **BLOCKED** — Verify station and vehicle collection ownership/schema against owner-approved staging data.
124. **BLOCKED** — Verify station/vehicle query behavior in an isolated Firebase staging project.
125. **BLOCKED** — Obtain operational owner approval for any vehicle availability data shown to dispatch staff.

## C. Citizen report and status safety

126. **DONE** — Add citizen SOS callable response parser and client contract tests.
127. **DONE** — Add explicit local-only consent UX preview for location precision and optional evidence attachments; choices are not persisted or transmitted.
128. **DONE** — Add citizen status lookup contract bound to authenticated citizen ownership.
129. **DONE** — Add negative tests for cross-citizen incident status access.
130. **BLOCKED** — Approve citizen identity, consent, abuse-control, privacy and retention policy before enabling intake.
131. **BLOCKED** — Create a separate Firebase staging project under owner control; production project `fire-buddy-f33c5` is not a staging target.
132. **BLOCKED** — Run citizen intake and status E2E tests against synthetic staging identities and records.
133. **BLOCKED** — Obtain privacy/legal review of location and evidence handling.
134. **BLOCKED** — Approve retention periods, deletion workflow and evidence-access audit.
135. **BLOCKED** — Owner acceptance of any citizen-facing report workflow before production activation.

## D. Prevention, risk intelligence and evidence

136. **DONE** — Add typed prevention-case repository contract with explicit local/demo/staging provenance.
137. **DONE** — Add prevention-case audit projection and transition regression tests.
138. **DONE** — Add building registry data contract with source, timestamp and quality metadata.
139. **DONE** — Add validation for missing, stale and conflicting building observations.
140. **DONE** — Add server-side evidence-upload authorization and storage-object descriptor contract with owner/consent checks, media/size bounds, and server-generated object paths.
141. **BLOCKED** — Approve evidence classification, malware/content scanning and retention controls.
142. **BLOCKED** — Obtain qualified review and labelled data before evaluating predictive risk models.
143. **BLOCKED** — Verify building registry and sensor integrations with authorized providers in staging.
144. **BLOCKED** — Approve human review, escalation and maintenance ownership for prevention cases.
145. **BLOCKED** — Obtain independent emergency-response review of risk outputs and user-facing language.

## E. Operations, provider integrations and assurance

146. **DONE** — Add source/freshness metadata contracts for map, weather and hotspot context.
147. **DONE** — Add provider timeout, quota, malformed-response and stale-data tests for existing adapters.
148. **BLOCKED** — Resolve authorized Supabase project access and reconcile the conflicting checked-in/project IDs.
149. **BLOCKED** — Perform owner-run backup/restore verification and document measured recovery objectives.
150. **BLOCKED** — Obtain independent application-security and qualified emergency-response sign-offs before live workflows.

## Release boundary

- No Firebase or Supabase hosted project is changed by this batch.
- No production rules, functions or indexes are deployed.
- No real SOS, dispatch, responder notification, caller tracking or provider action is activated.
- AI remains advisory; it cannot assign jurisdiction, authorize dispatch or issue site-specific evacuation instructions.
- Any task requiring owner policy, hosted staging, provider credentials or independent human review remains BLOCKED until evidence is supplied.


## Verification update — 2026-12-27

- Tasks **101–112** are implemented in this branch: Firebase Admin paginated incident feed, canonical organization/station scoping, unassigned-record exclusion, cursor validation, privacy-minimized DTO, indexes, browser response contract, authenticated callable client and dedicated feed hook.
- Tasks **128–129** are implemented: citizen incident status is available only to the authenticated owner of a `citizen_sos` record; absent and non-owned IDs return the same not-found response. Synthetic ownership tests cover cross-citizen denial.
- Exact-head commit `c786548a9543b649685c92dfb9af96861021fb9d` passed CI (including Functions build/tests, TypeScript build/typecheck, trusted backend typecheck, ESLint, unit tests and bundle budget), dependency audit, full-history secret scan, Firestore rules emulator tests and browser smoke tests.
- These are repository and emulator results only. No hosted Firebase project, production indexes, rules or functions were deployed. No live SOS or dispatch workflow was enabled.
- Tasks 113–127 and 130–150 remain NOT STARTED or BLOCKED as individually labelled; do not treat this batch as fully complete or production-ready.


- Task **126** now validates citizen SOS callable receipts with a strict incident-ID, persisted-status and replay-flag contract; malformed responses fail closed. A focused contract test was added.


## Additional implementation update — 2026-12-27

- **113–116 DONE:** Added the staff-authorized read-only incident feed panel, pagination control, duplicate-safe feed hook, query-observation label (explicitly not represented as source freshness), and a route-level state that never substitutes demo records when authorization/backend access fails. No assignment, dispatch or mutation controls are exposed.
- **136–137 DONE:** Added a typed prevention-case repository/provenance contract and immutable minimal audit projection, with tests for provenance, invalid identifiers, statuses and audit projection validation. This is a domain contract only; it does not claim persistence.
- **138–139 DONE:** Added a building-observation registry contract with source identity, quality and timestamps; validation rejects stale/future/malformed/out-of-range observations and detects materially conflicting independent readings for human verification.
- **146 DONE:** Added provider/source/timestamp/expiry/freshness contracts for map, weather and hotspot context, including explicit fresh/stale/unknown/future-dated states.
- The latest code commit `874b624b7de282cde79020b7d5b903f6c38c1e8b` passed CI, dependency audit and full-history secret scan. Browser smoke and Firestore emulator checks were still running at the time of this update.
- No provider adapter was connected to the new provenance contract; task 147 remains NOT STARTED. Hosted provider verification remains blocked.


- **Task 140 IN PROGRESS:** Added a server-side citizen evidence-upload authorization policy contract requiring owner identity, explicit evidence consent, an owned citizen SOS record, allowlisted media types and a 10 MiB size ceiling, with unit tests. A Firebase Storage object creation/signing/scanning integration is not implemented or enabled.
- **Task 147 IN PROGRESS:** Added and wired provider response classification into route-matrix, route computation, nearby services and FIRMS adapters. Added Deno tests for quota (429), timeout, server failure, malformed payload and stale/future timestamps. Exact-head Deno workflow verification is pending.


- **Tasks 118 and 120 DONE:** Existing station and vehicle single-record DTO parsers enforce field allowlists and bounded labels/status vocabularies; their contract tests cover malformed and privacy-sensitive extra fields. These are item-level contracts only, not paginated directory feeds.


- **Task 147 DONE:** Shared provider resilience handling is wired into route-matrix, route computation, nearby emergency services and FIRMS. The Deno type-check and provider resilience tests passed on commit `27409c6666355e1544b39d388efcabbcf06ba0ca`, including quota, timeout, unavailable, malformed JSON and stale/future timestamp cases.


- Tasks **117, 119, 121 and 122** are now explicitly **BLOCKED** rather than unstarted: a secure station/vehicle directory query and matching indexes cannot be safely specified until the owner confirms the collection ownership fields, station document identity model and approved staging schema. Existing client listeners are not an acceptable substitute for tenant-scoped server reads.


- **Task 127 implementation added:** Citizen information portal now includes explicit no-location / approximate / precise location choices and optional evidence consent. The preview clearly states that it does not request location, select files, persist choices, upload evidence or submit an SOS. Added component tests for default-deny and user choice behavior. Exact-head CI verification is pending.
- **Task 140 implementation boundary:** Added a server-side owner/consent/media/size authorization policy and negative tests. The task remains IN PROGRESS because the actual Storage integration, content scanning, retention policy and staging verification are not available; Storage rules remain deny-all.


- **Task 140 DONE (contract scope):** Added runtime-validated owner/incident/consent/media/size authorization and a server-generated storage object descriptor that rejects caller path injection. Tests cover cross-owner denial, missing consent, unsupported media, size limits and unsafe evidence IDs. This is the requested storage contract, not an upload implementation: Firebase Storage rules remain deny-all; no signed URL, object write, malware scan or retention job is enabled. Those controls remain separate release gates under tasks 141 and 131–135.


## Directory implementation update — 2026-12-27

- Added a Firebase Admin directory repository with bounded pagination for the proposed canonical station subcollection `organizations/{organizationId}/stations` and tenant/station-scoped root `vehicles` records.
- Added `listAuthorizedStations` and `listAuthorizedVehicles` callables. Both derive organization, role and station IDs from verified canonical membership; request payloads accept only page size and cursor. Both are disabled by default behind `FIREBUDDY_DIRECTORY_FEEDS_ENABLED=true` and are not deployed.
- Added server-side cursor-anchor scope checks and minimal DTO projections. Vehicle location, crew and route fields are not returned.
- Added Firestore composite index definitions and repository tests for organization isolation, station isolation, cursor misuse, malformed ownership, page bounds and privacy minimization.
- Added a tested reusable directory UI shell with loading, empty, stale and error states. It is not yet wired to an active page or enabled backend.
- **Schema caveat:** these repository adapters target the proposed ownership model in `docs/FIRESTORE_AUTHORIZATION_AND_OWNERSHIP_MODEL.md`. The actual owner-controlled staging schema has not been inspected. Do not enable the feature flag or deploy until tasks 123–124 verify the collection paths and indexes in isolated staging.


- **Task 121 DONE (reusable UI contract):** Added and tested `AuthorizedDirectoryPanel`, which renders explicit loading, empty, stale, available and unavailable/error states. It is intentionally not mounted as an active operational directory page until staging schema verification and directory-feed enablement are approved.


- **Tasks 117, 119 and 122 DONE:** The bounded station and vehicle directory repositories, disabled-by-default staging-only callables, composite index definitions and query-contract tests passed exact-head CI and Firestore emulator verification on commit `39c717bfc6deaace080b592fff3eb0408b2f45a6`. Actual hosted staging schema verification remains task 123–124 and is still required before setting the feature flags.


## Authoritative status reconciliation — 2026-12-27

This section supersedes earlier progress snapshots in this file where they conflict with the numbered task statuses above. Current numbered status is **33 DONE / 0 IN PROGRESS / 17 BLOCKED**. Tasks 117–122 and 140 are DONE for their repository implementation/contract scope; tasks 123–125 and 141–145 remain blocked on owner-controlled staging, policy and qualified review. Tasks 148–150 remain blocked on authorized Supabase access, owner-run recovery evidence and independent sign-off. Exact-head PR #47 checks passed on commit `68d227f8cc0d23dbaf08829de0dec4c92aba9df0`; later repository commits will receive their own checks. No hosted deployment or operational activation is implied.
