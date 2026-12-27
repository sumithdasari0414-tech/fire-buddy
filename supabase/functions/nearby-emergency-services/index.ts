// Secure server-side proximity lookup.
// Finds real nearby emergency services (fire stations, hospitals, police, and other
// relevant facilities) around a verified incident coordinate using the Google
// Places API (New) through the Lovable connector gateway. The provider key never
// reaches the browser. No results are invented: whatever Google returns is what
// the client sees, and an empty list stays empty.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { authorizeStaff } from '../_shared/firebaseAuth.ts';
import { EDGE_FUNCTION_POLICIES } from '../_shared/edgeFunctionPolicy.ts';
import { readProviderJson, classifyProviderException } from '../_shared/providerResilience.ts';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/google_maps';

const CATEGORIES: Record<string, string[]> = {
  fire_station: ['fire_station'],
  hospital: ['hospital'],
  police: ['police'],
  other: ['pharmacy', 'doctor'],
};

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
  const authorization = await authorizeStaff(req, 'nearby-emergency-services', EDGE_FUNCTION_POLICIES['nearby-emergency-services'].allowedRoles, EDGE_FUNCTION_POLICIES['nearby-emergency-services'].maxPerMinute);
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
      return json({ error: 'Places provider is not configured' }, 503);
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Invalid JSON body' }, 400);
    }
    const { center: rawCenter, radiusMeters: rawRadius } = (body ?? {}) as Record<string, unknown>;
    const center = parsePoint(rawCenter);
    if (!center) return json({ error: 'center must be a valid {lat,lng} coordinate' }, 400);

    // Bounded radius and per-category result caps keep provider usage predictable.
    const radius = Math.min(Math.max(Number(rawRadius) || 8000, 500), 20000);
    const results: Array<Record<string, unknown>> = [];
    const failures: string[] = [];

    for (const [category, includedTypes] of Object.entries(CATEGORIES)) {
      const res = await fetch(`${GATEWAY_URL}/places/v1/places:searchNearby`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          'X-Connection-Api-Key': GOOGLE_MAPS_API_KEY,
          'Content-Type': 'application/json',
          'X-Goog-FieldMask': [
            'places.id',
            'places.displayName',
            'places.formattedAddress',
            'places.location',
            'places.primaryTypeDisplayName',
            'places.nationalPhoneNumber',
            'places.googleMapsUri',
          ].join(','),
        },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          includedTypes,
          maxResultCount: category === 'other' ? 3 : 5,
          rankPreference: 'DISTANCE',
          languageCode: 'en',
          locationRestriction: {
            circle: {
              center: { latitude: center.lat, longitude: center.lng },
              radius,
            },
          },
        }),
      });

      const provider = await readProviderJson(res);
      if (!provider.ok) {
        console.error(`Places searchNearby failed for ${category} [${provider.reason}]`);
        failures.push(`${category}: ${provider.reason}`);
        continue;
      }

      const data = provider.data as Record<string, unknown>;
      const places = Array.isArray(data.places)
        ? (data.places as Array<Record<string, unknown>>)
        : [];
      for (const place of places) {
        const location = place.location && typeof place.location === 'object'
          ? place.location as Record<string, unknown>
          : {};
        const displayName = place.displayName && typeof place.displayName === 'object'
          ? place.displayName as Record<string, unknown>
          : {};
        const primaryTypeDisplayName = place.primaryTypeDisplayName && typeof place.primaryTypeDisplayName === 'object'
          ? place.primaryTypeDisplayName as Record<string, unknown>
          : {};
        const lat = Number(location.latitude);
        const lng = Number(location.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        results.push({
          id: String(place.id ?? ''),
          category,
          name: typeof displayName.text === 'string' ? displayName.text : 'Unnamed facility',
          address: typeof place.formattedAddress === 'string' ? place.formattedAddress : null,
          typeLabel: typeof primaryTypeDisplayName.text === 'string' ? primaryTypeDisplayName.text : null,
          phone: typeof place.nationalPhoneNumber === 'string' ? place.nationalPhoneNumber : null,
          mapsUri: typeof place.googleMapsUri === 'string' ? place.googleMapsUri : null,
          location: { lat, lng },
        });
      }
    }

    if (results.length === 0 && failures.length === Object.keys(CATEGORIES).length) {
      return json({ error: 'Places lookup failed', details: failures.join('; ') }, 502);
    }

    return json({
      services: results,
      radiusMeters: radius,
      partialFailures: failures,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    const failure = classifyProviderException(error);
    console.error(`nearby-emergency-services failed [${failure}]`);
    return json({ error: 'Nearby services lookup is temporarily unavailable', reason: failure }, failure === 'timeout' ? 504 : 502);
  }
});
