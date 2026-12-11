// Secure proxy to Google Cloud Translation v2. Key stays server-side.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { authorizeStaff } from '../_shared/firebaseAuth.ts';
import { EDGE_FUNCTION_POLICIES } from '../_shared/edgeFunctionPolicy.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const authorization = await authorizeStaff(req, 'translate-ui', EDGE_FUNCTION_POLICIES['translate-ui'].allowedRoles, EDGE_FUNCTION_POLICIES['translate-ui'].maxPerMinute);
  if (authorization.response) return authorization.response;
  const json = (b: unknown, s = 200) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  try {
    const key = Deno.env.get('GOOGLE_TRANSLATE_API_KEY');
    if (!key) return json({ unavailable: true, reason: 'Translation provider not configured' });
    const { texts, target } = await req.json();
    if (!Array.isArray(texts) || texts.length === 0 || texts.length > 128 ||
        !texts.every((t) => typeof t === 'string' && t.length < 500) ||
        typeof target !== 'string' || !/^[a-z]{2,3}(-[A-Z]{2})?$/.test(target)) {
      return json({ error: 'Invalid input' }, 400);
    }
    const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: texts, source: 'en', target, format: 'text' }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      console.error(`Translation provider failed [${res.status}]`);
      return json({ error: 'Translation provider request failed' }, 502);
    }
    const data = await res.json();
    return json({ translations: data.data.translations.map((t: { translatedText: string }) => t.translatedText) });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`Translation proxy failed [${errorName}]`);
    return json({ error: 'Translation service is temporarily unavailable' }, 502);
  }
});
