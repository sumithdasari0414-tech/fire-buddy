# Firebase staging configuration reference

This is an operator checklist for a future isolated staging environment. It
does not authorize a deployment or change the active Firebase project.

## Browser build-time variables

The browser build recognizes these variables:

| Variable | Requirement | Purpose |
|---|---|---|
| `VITE_FIREBUDDY_BACKEND_ENV` | Set to `staging` only for an approved staging build | Enables use of supplied hosted Firebase config instead of the local demo fallback |
| `VITE_FIREBASE_API_KEY` | Required | Firebase web app configuration |
| `VITE_FIREBASE_AUTH_DOMAIN` | Required | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Required | Exact isolated staging project ID |
| `VITE_FIREBASE_APP_ID` | Required | Firebase web app ID |
| `VITE_FIREBASE_APP_CHECK_SITE_KEY` | Required for deployed callable use | reCAPTCHA v3 site key for Firebase App Check |
| `VITE_FIREBASE_STORAGE_BUCKET` | Optional | Firebase Storage configuration |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Optional | Firebase messaging configuration |
| `VITE_FIREBASE_MEASUREMENT_ID` | Optional | Analytics configuration |

VITE_SUPABASE_PROJECT_REF is also required for hosted Supabase staging and must match the project subdomain in VITE_SUPABASE_URL exactly. A mismatched or absent reference keeps the Supabase client on its local placeholder. The Supabase CLI target in supabase/config.toml is separate and must be reconciled before any CLI deployment.

The first four Firebase values are necessary but not sufficient: runtime
configuration is considered configured only when the staging opt-in flag is
exactly enabled and the values are non-placeholder. Missing or partial values
fall back to the local demo project.

## Security requirements

- All `VITE_*` values are browser-visible. Never place service-account JSON,
  private keys, Admin SDK credentials, passwords or other secrets in them.
- Register the staging web app in the same isolated Firebase project used by
  the Functions deployment. Configure App Check with reCAPTCHA v3 and the
  correct staging site key and allowed domains.
- Deployed callable functions enforce App Check. Without a valid client token,
  requests fail closed.
- The Functions runtime uses its server-side application credentials; do not
  copy Admin credentials into the browser build.
- Keep Firestore browser rules deny-all until a separately reviewed browser
  authorization model is approved.
- Use synthetic test records only. Do not use real caller, incident, location
  or responder data during staging verification.

## Preconditions before any staging deployment

1. Project owner confirms the exact isolated staging Firebase project and web
   app registration.
2. Project owner confirms the canonical organization/staff/station schema and
   resolves multi-organization and multi-station membership policy.
3. App Check is registered and the site key is provisioned through the approved
   secret/configuration channel.
4. Functions dependency lockfile and exact-head CI are green.
5. Backup/restore, monitoring, alert routing, privacy review and operational
   approval are complete.

Until those prerequisites are explicitly satisfied, keep the branch
undeployed and the application non-operational.


## Disabled-by-default directory feed opt-in

The station/vehicle paginated directory callables require both server-side environment values to match exactly:
- `FIREBUDDY_DIRECTORY_FEEDS_ENABLED=true`
- `FIREBUDDY_BACKEND_ENV=staging`

They remain disabled in production and when either value is missing or malformed. Do not set these values until the owner confirms the actual Firestore collection paths and indexes against the isolated staging schema and approves the read-only directory data.
