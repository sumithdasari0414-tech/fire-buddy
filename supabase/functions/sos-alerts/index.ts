import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { firebaseCorsHeaders, requireFirebaseIdentity } from '../_shared/firebase-auth.ts';
import { readBoundedJson } from '../_shared/bounded-json.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...firebaseCorsHeaders, 'Content-Type': 'application/json' },
});

const CreateAlert = z.object({
  action: z.literal('create'),
  emergency_type: z.enum(['fire', 'medical', 'police', 'general']).default('general'),
  caller_name: z.string().trim().max(120).nullable().optional(),
  caller_phone: z.string().trim().max(40).nullable().optional(),
  latitude: z.number().finite().min(-90).max(90).nullable().optional(),
  longitude: z.number().finite().min(-180).max(180).nullable().optional(),
  accuracy: z.number().finite().min(0).max(100_000).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  language: z.string().trim().max(20).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

const ListAlerts = z.object({ action: z.literal('list') });
const UpdateAlert = z.object({
  action: z.literal('update'),
  id: z.string().uuid(),
  from: z.enum(['active', 'acknowledged', 'dispatched']),
  status: z.enum(['acknowledged', 'resolved', 'false_alarm']),
});
const Body = z.discriminatedUnion('action', [CreateAlert, ListAlerts, UpdateAlert]);

type StaffRole = 'viewer' | 'responder' | 'dispatcher' | 'admin';
const staffRoles = new Set<StaffRole>(['viewer', 'responder', 'dispatcher', 'admin']);
const responders = new Set<StaffRole>(['responder', 'dispatcher', 'admin']);
const dispatchers = new Set<StaffRole>(['dispatcher', 'admin']);

function getRole(role: string | null): StaffRole | null {
  return role && staffRoles.has(role as StaffRole) ? role as StaffRole : null;
}

const serviceUrl = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const database = serviceUrl && serviceKey
  ? createClient(serviceUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: firebaseCorsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!database) return json({ error: 'SOS service is not configured.' }, 503);

  let identity;
  try {
    identity = await requireFirebaseIdentity(req);
  } catch {
    return json({ error: 'A valid Firebase sign-in is required.' }, 401);
  }

  const requestBody = await readBoundedJson(req, 16_384);
  if (!requestBody.ok) {
    return json({ error: requestBody.status === 413 ? 'Request is too large.' : 'Invalid request.' }, requestBody.status);
  }
  const parsed = Body.safeParse(requestBody.value);
  if (!parsed.success) return json({ error: 'Invalid request.' }, 400);
  const body = parsed.data;
  const role = getRole(identity.role);
  const isStaff = identity.emailVerified && identity.signInProvider !== 'anonymous' && role !== null;

  if (body.action === 'create') {
    const { latitude, longitude } = body;
    if ((latitude == null) !== (longitude == null)) {
      return json({ error: 'Latitude and longitude must be sent together.' }, 400);
    }
    const { data, error } = await database.from('sos_alerts').insert({
      emergency_type: body.emergency_type,
      caller_name: body.caller_name ?? null,
      caller_phone: body.caller_phone ?? null,
      latitude: body.latitude ?? null,
      longitude: body.longitude ?? null,
      accuracy: body.accuracy ?? null,
      address: body.address ?? null,
      city: body.city ?? null,
      language: body.language ?? null,
      notes: body.notes ?? null,
      caller_uid: identity.uid,
      status: 'active',
    }).select('id, status, created_at').single();
    if (error || !data) {
      if (error?.code === '23505') {
        return json({ error: 'You already have an open SOS alert.' }, 409);
      }
      console.error('SOS create failed:', error?.code ?? 'no-row');
      return json({ error: 'Could not save the SOS alert.' }, 503);
    }
    return json({ alert: data });
  }

  if (!isStaff || !role) return json({ error: 'Verified staff access is required.' }, 403);
  if (body.action === 'list') {
    const { data, error } = await database.from('sos_alerts')
      .select('id, caller_name, caller_phone, latitude, longitude, accuracy, address, city, emergency_type, status, language, notes, created_at')
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) {
      console.error('SOS list failed:', error.code);
      return json({ error: 'Could not load SOS alerts.' }, 503);
    }
    return json({ alerts: data ?? [] });
  }

  const canAcknowledge = body.from === 'active' && body.status === 'acknowledged' && responders.has(role);
  const canClose = ['active', 'acknowledged', 'dispatched'].includes(body.from)
    && body.status === 'resolved' && responders.has(role);
  const canMarkFalse = ['active', 'acknowledged'].includes(body.from)
    && body.status === 'false_alarm' && dispatchers.has(role);
  if (!canAcknowledge && !canClose && !canMarkFalse) {
    return json({ error: 'This staff role cannot make that status change.' }, 403);
  }

  const { data, error } = await database.from('sos_alerts')
    .update({ status: body.status, status_updated_by_uid: identity.uid })
    .eq('id', body.id)
    .eq('status', body.from)
    .select('id, status, updated_at')
    .maybeSingle();
  if (error) {
    console.error('SOS update failed:', error.code);
    return json({ error: 'Could not update the SOS alert.' }, 503);
  }
  if (!data) return json({ error: 'The alert changed or no longer exists. Refresh and try again.' }, 409);
  return json({ alert: data });
});


