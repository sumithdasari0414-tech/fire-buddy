
CREATE TABLE IF NOT EXISTS public.sos_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  caller_name text,
  caller_phone text,
  latitude double precision,
  longitude double precision,
  accuracy double precision,
  address text,
  city text,
  emergency_type text NOT NULL DEFAULT 'general',
  status text NOT NULL DEFAULT 'active',
  language text DEFAULT 'en',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sos_alerts ENABLE ROW LEVEL SECURITY;

-- Client traffic goes through a Firebase-authenticated Edge Function that uses
-- the server-side service role. Do not grant direct client access or add public
-- policies here; the follow-up migration adds caller identity and safeguards.
REVOKE ALL ON TABLE public.sos_alerts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.sos_alerts TO service_role;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS update_sos_alerts_updated_at ON public.sos_alerts;
CREATE TRIGGER update_sos_alerts_updated_at
  BEFORE UPDATE ON public.sos_alerts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.sos_alerts REPLICA IDENTITY FULL;
