DROP POLICY IF EXISTS "Signed-in users can view SOS alerts" ON public.sos_alerts;
DROP POLICY IF EXISTS "Signed-in users can update SOS alerts" ON public.sos_alerts;
REVOKE ALL ON public.sos_alerts FROM anon, authenticated;
GRANT ALL ON public.sos_alerts TO service_role;