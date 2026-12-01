# FireBuddy — Security Fix Verification Report (2026-12-01)

**Deployment status:** nothing deployed or published. Database changes apply to the shared Lovable Cloud backend (preview and published share one instance). No SOS records were read, created or exposed. No accounts were created.

## 1. Changes
| Item | Change |
|---|---|
| Auth setting | Leaked-password (HIBP) check enabled. |
| `drizzle/migrations/0000_lock_down_sos_alerts.sql` | Removed public `USING (true)` / `WITH CHECK (true)` policies; anon revoked. Signed-in users kept read/update. |
| `drizzle/migrations/0001_sos_alerts_backend_only.sql` | **New in this task.** Removed the signed-in policies and revoked all access for `anon` and `authenticated`. Only `service_role` (trusted backend code) can reach the table. RLS stays on with no client policies. |
| `src/components/dashboard/SosAlertsPanel.tsx` | Read errors were silently ignored, and the panel showed a green "live" badge with 0 active. It now shows "SOS feed unavailable" and no records. |
| `src/test/sosAlertsAccess.test.tsx` | New regression test for the denied-access state. |

### Why the first fix was not enough
Email sign-up is open (`/auth/v1/settings` shows email enabled, no invite gate). The rule "any signed-in user" therefore let anyone register and then read callers' names, phones and locations. The table has no owner column, and no staff role exists on this backend, so no correct scoped rule could be written. Deny-all is the safe state.

## 2. Leaked-password protection
| Scenario | Result |
|---|---|
| Sign-up with known-compromised password (`password123`, synthetic email `firebuddy-sec-test@example.invalid`) | **422 `weak_password`, reasons `["pwned"]`**. No account was created. VERIFIED |
| Sign-up with an accepted password | NOT RUN: it would create a real account on the shared backend |
| Password change (accepted / compromised) | NOT RUN: needs a signed-in account. The app has no backend sign-in or password-change screen. The auth server applies the same check to password updates (documented behaviour, not tested here). |
| HIBP service unavailable | NOT TESTABLE from here |

## 3. SOS access (signed-out visitor, publishable key, REST)
| Operation | Result |
|---|---|
| SELECT | 401 permission denied |
| INSERT | 401 permission denied |
| UPDATE | 401 permission denied |
| DELETE | 401 permission denied |
Database state after the fix (queried): RLS on, 0 policies, `anon` and `authenticated` have no SELECT/INSERT/UPDATE rights. A signed-in user is therefore denied at the privilege level. Authorised-staff access: **does not exist** (by design until integration is built).

## 4. Firebase / backend authentication compatibility
- Staff identity provider: **Firebase Authentication** (email/password with custom-claim roles, `src/integrations/firebase/staffAuth.ts`).
- SOS backend: **Lovable Cloud auth, a separate provider.** No identity exchange, no third-party token integration, and no role mapping exist. A Firebase ID token is **not** accepted by these database policies.
- The `firebase-roles` function verifies Firebase ID tokens (with revocation check) using Admin SDK credentials, but it is **not deployed** and needs `FIREBASE_SERVICE_ACCOUNT`.
- **Missing work (pick one):** (a) a backend function that verifies the Firebase ID token and role claim, then reads SOS with trusted credentials and returns only what that role may see; or (b) move SOS alerts into Firestore under the proposed role rules. Either way, test expired, revoked and wrong-role tokens.

## 5. Preview
SOS Alerts tab rendered "SOS feed unavailable…" with no records (headless Chromium, 1280×1800). Console showed only pre-existing React ref warnings from `App`; there were no SOS-related errors. No live alerts were invented.

## 6. Regression tests
`npx vitest run` → exit 0, 3 files, **12/12 passed** (includes the 10 logic tests from the handover and the new SOS denied-state test).

## Verdict
| Fix | Implemented | Verified | Ready for staging |
|---|---|---|---|
| Leaked-password protection | Yes | Partially (sign-up rejection verified; password-change flow untested) | Yes, as a setting. Confirm the password-change flow once a sign-in screen exists. |
| SOS access restriction | Yes (deny-all to clients) | Yes for signed-out visitors and the privilege state; signed-in denial confirmed by grants, not by a live account | Yes as a lockdown. The SOS feature is **not** staging-ready until the staff identity integration in §4 exists. |
