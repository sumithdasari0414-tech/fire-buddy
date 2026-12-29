-- Keep caller names, phone numbers, locations, and SOS status changes behind
-- the Firebase-authenticated sos-alerts Edge Function.
ALTER TABLE public.sos_alerts
  ADD COLUMN IF NOT EXISTS caller_uid text,
  ADD COLUMN IF NOT EXISTS status_updated_by_uid text;

CREATE INDEX IF NOT EXISTS sos_alerts_created_at_desc_idx
  ON public.sos_alerts (created_at DESC);

-- A caller may have only one active SOS at a time. This is enforced by Postgres
-- so simultaneous requests cannot create duplicate active alerts.
CREATE UNIQUE INDEX IF NOT EXISTS sos_alerts_one_open_per_caller_idx
  ON public.sos_alerts (caller_uid)
  WHERE caller_uid IS NOT NULL AND status IN ('active', 'acknowledged', 'dispatched');

DROP POLICY IF EXISTS "Anyone can create SOS alerts" ON public.sos_alerts;
DROP POLICY IF EXISTS "Anyone can view SOS alerts" ON public.sos_alerts;
DROP POLICY IF EXISTS "Anyone can update SOS alerts" ON public.sos_alerts;

REVOKE ALL ON TABLE public.sos_alerts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.sos_alerts TO service_role;


