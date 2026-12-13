-- FireBuddy SOS backend lockdown.
-- The original bootstrap migration created permissive anon/authenticated policies.
-- SOS intake and client-side realtime are intentionally disabled until a separately
-- reviewed trusted server workflow, identity bridge, and operational runbook exist.
--
-- This migration is deliberately deny-by-default for browser clients. Supabase
-- service_role (used only by trusted server-side code) retains its platform-level
-- RLS bypass. Never expose the service-role key to a client.

DROP POLICY IF EXISTS "Anyone can create SOS alerts" ON public.sos_alerts;
DROP POLICY IF EXISTS "Anyone can view SOS alerts" ON public.sos_alerts;
DROP POLICY IF EXISTS "Anyone can update SOS alerts" ON public.sos_alerts;

ALTER TABLE public.sos_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_alerts FORCE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.sos_alerts FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.sos_alerts FROM authenticated;

-- The client panel is locked pending trusted staff identity verification, so
-- remove the table from Realtime as an additional exposure-reduction measure.
ALTER PUBLICATION supabase_realtime DROP TABLE public.sos_alerts;

COMMENT ON TABLE public.sos_alerts IS
  'Restricted emergency data. Browser roles anon/authenticated have no table privileges or RLS policies. Trusted server-only access requires separately reviewed authorization.';
