import { FunctionsHttpError } from '@supabase/supabase-js';
import { auth } from '@/integrations/firebase/contacts';
import { isSupabaseConfigured, supabase } from './client';

/** Invoke a protected Edge Function with a verified Firebase staff ID token. */
export async function invokeStaffFunction<T>(functionName: string, body: Record<string, unknown>): Promise<T> {
  if (!isSupabaseConfigured) {
    throw new Error('Backend services are not configured in this environment. This demo cannot call protected services.');
  }
  const user = auth.currentUser;
  if (!user || user.isAnonymous) throw new Error('Sign in with a staff account to use this service.');
  if (!user.emailVerified) throw new Error('Verify your staff email before using this service.');
  const idToken = await user.getIdToken(true);
  const { data, error } = await supabase.functions.invoke(functionName, {
    body,
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (error) {
    let message = error.message || 'Protected service request failed';
    if (error instanceof FunctionsHttpError) {
      try {
        const payload = await error.context.json();
        if (typeof payload?.error === 'string') message = payload.error;
      } catch { /* retain SDK error */ }
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}
