import { supabase } from '@/integrations/supabase/client';
import { auth, ensureUser } from './contacts';

type FunctionInvokeOptions = { body?: unknown; headers?: Record<string, string> };

/** Invoke a Supabase Edge Function with a verified Firebase identity token. */
export async function invokeFirebaseFunction<T = unknown>(
  functionName: string,
  options?: FunctionInvokeOptions,
) {
  const user = auth.currentUser ?? await ensureUser();
  const idToken = await user.getIdToken();
  const headers = {
    ...options?.headers,
    'x-firebase-id-token': idToken,
  };
  return supabase.functions.invoke<T>(functionName, { ...options, headers });
}

