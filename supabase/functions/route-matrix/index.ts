// Secure server-side batch routing.
// Computes real traffic-aware driving distance and duration from several verified
// origins (fire stations, hospitals, police facilities, responder vehicles) to one
// incident coordinate using the Google Routes API through the Lovable connector
// gateway. The provider key never reaches the browser. Unroutable origins are
// reported as such — nothing is estimated.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { authorizeStaff } from '../_shared/firebaseAuth.ts';
import { EDGE_FUNCTION_POLICIES } from '../_shared/edgeFunctionPolicy.ts';
import { readProviderJson, classifyProviderException } from '../_shared/providerResilience.ts';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/google_maps';
const MAX_ORIGINS = 15;

interface LatLng { lat: number; lng: number }

function parsePoint(raw: unknown): LatLng | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const lat = Number(o.lat);
  const lng = Number(o.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const authorization = await authorizeStaff(req, 'route-matrix', EDGE_FUNCTION_POLICIES['route-matrix'].allowedRoles, EDGE_FUNCTION_POLICIES['route-matrix'].maxPerMinute);
  if (authorization.response) return authorization.response;

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  try {
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const GOOGLE_MAPS_API_KEY = Deno.env.get('GOOGLE_MAPS_API_KEY');
    if (!LOVABLE_API_KEY || !GOOGLE_MAPS_API_KEY) {
      return json({ error: 'Routing provider is not configured' }, 503);
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Invalid JSON body' }, 400);
    }
    const { origins: rawOrigins, destination: rawDestination } = (body ?? {}) as Record<string, unknown>;
    const destination = parsePoint(rawDestination);
    if (!destination) return json({ error: 'destination must be a valid {lat,lng} coordinate' }, 400);
    if (!Array.isArray(rawOrigins) || rawOrigins.length === 0 || rawOrigins.length > MAX_ORIGINS) {
      return json({ error: `origins must contain between 1 and ${MAX_ORIGINS} entries` }, 400);
    }

    const parsed = rawOrigins.map((o) => {
      const rec = (o ?? {}) as Record<string, unknown>;
      const key = typeof rec.key === 'string' ? rec.key.trim() : '';
      return { key, point: parsePoint(rec.point ?? rec) };
    });
    if (parsed.some((origin) => !/^[A-Za-z0-9_-]{1,80}$/.test(origin.key))) {
      return json({ error: 'Every origin must have a valid key' }, 400);
    }
    const routable = parsed.filter((p) => p.point);
    if (routable.length === 0) {
      return json({ error: 'no origins had valid coordinates' }, 400);
    }

    const res = await fetch(`${GATEWAY_URL}/routes/distanceMatrix/v2:computeRouteMatrix`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        'X-Connection-Api-Key': GOOGLE_MAPS_API_KEY,
        'Content-Type': 'application/json',
        'X-Goog-FieldMask': 'originIndex,destinationIndex,distanceMeters,duration,condition',
      },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        origins: routable.map((o) => ({
          waypoint: { location: { latLng: { latitude: o.point!.lat, longitude: o.point!.lng } } },
        })),
        destinations: [
          { waypoint: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } } },
        ],
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
        languageCode: 'en-IN',
        units: 'METRIC',
      }),
    });

    const provider = await readProviderJson(res);
    if (!provider.ok) {
      console.error(`Route matrix provider failed [${provider.reason}]`);
      return json({ error: 'Routing provider response unavailable', reason: provider.reason }, provider.httpStatus);
    }

    const rows = Array.isArray(provider.data) ? provider.data as Array<Record<string, unknown>> : [];
    const results = (Array.isArray(rows) ? rows : []).flatMap((row) => {
      const idx = Number(row.originIndex);
      const origin = routable[idx];
      if (!origin) return [];
      const condition = String(row.condition ?? '');
      if (condition !== 'ROUTE_EXISTS') return [];
      const distanceMeters = Number(row.distanceMeters);
      const durationSeconds = Number(String(row.duration ?? '').replace('s', ''));
      if (!Number.isFinite(distanceMeters) || !Number.isFinite(durationSeconds)) return [];
      return [{ key: origin.key, distanceMeters, durationSeconds }];
    });

    return json({ results, computedAt: new Date().toISOString() });
  } catch (error) {
    const failure = classifyProviderException(error);
    console.error(`route-matrix failed [${failure}]`);
    return json({ error: 'Route matrix service is temporarily unavailable', reason: failure }, failure === 'timeout' ? 504 : 502);
  }
});
