DROP POLICY IF EXISTS "Anyone can create SOS alerts" ON public.sos_alerts;
DROP POLICY IF EXISTS "Anyone can update SOS alerts" ON public.sos_alerts;
DROP POLICY IF EXISTS "Anyone can view SOS alerts" ON public.sos_alerts;
REVOKE ALL ON public.sos_alerts FROM anon;
GRANT SELECT, UPDATE ON public.sos_alerts TO authenticated;
GRANT ALL ON public.sos_alerts TO service_role;
CREATE POLICY "Signed-in users can view SOS alerts" ON public.sos_alerts FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Signed-in users can update SOS alerts" ON public.sos_alerts FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);