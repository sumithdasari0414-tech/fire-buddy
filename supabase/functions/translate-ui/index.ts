// Secure proxy to Google Cloud Translation v2. Key stays server-side.
import { firebaseCorsHeaders, requireFirebaseIdentity } from '../_shared/firebase-auth.ts';
import { readBoundedJson } from '../_shared/bounded-json.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: firebaseCorsHeaders });
  const json = (b: unknown, s = 200) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...firebaseCorsHeaders, 'Content-Type': 'application/json' } });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    await requireFirebaseIdentity(req);
  } catch {
    return json({ error: 'A valid sign-in is required.' }, 401);
  }

  try {
    const key = Deno.env.get('GOOGLE_TRANSLATE_API_KEY');
    if (!key) return json({ unavailable: true, reason: 'Translation provider not configured' });
    const requestBody = await readBoundedJson(req, 72_000);
    if (!requestBody.ok) {
      return json({ error: requestBody.status === 413 ? 'Request is too large.' : 'Invalid input' }, requestBody.status);
    }
    const { texts, target } = (requestBody.value ?? {}) as Record<string, unknown>;
    if (!Array.isArray(texts) || texts.length === 0 || texts.length > 128 ||
        !texts.every((t) => typeof t === 'string' && t.length < 500) ||
        typeof target !== 'string' || !/^[a-z]{2,3}(-[A-Z]{2})?$/.test(target)) {
      return json({ error: 'Invalid input' }, 400);
    }
    const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: texts, source: 'en', target, format: 'text' }),
    });
    const data = await res.json();
    if (!res.ok) {
      console.error(`Translation provider failed [${res.status}]`);
      return json({ error: 'Translation is temporarily unavailable.' }, 502);
    }
    return json({ translations: data.data.translations.map((t: { translatedText: string }) => t.translatedText) });
  } catch {
    console.error('Translation request failed.');
    return json({ error: 'Translation is temporarily unavailable.' }, 503);
  }
});
