// Staff authentication (email/password) and trusted role reading.
// The displayed role is sourced from the server's canonical active membership,
// never from a client-readable custom claim. Backend authorization remains
// authoritative for every protected operation.
import {
  createUserWithEmailAndPassword, onIdTokenChanged, sendEmailVerification,
  signInWithEmailAndPassword, signOut, type User,
} from 'firebase/auth';
import { auth } from './contacts';
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';
import { getMyStaffContext } from './staffContext';

export type StaffRole = 'viewer' | 'responder' | 'dispatcher' | 'admin';
export const ROLES: StaffRole[] = ['viewer', 'responder', 'dispatcher', 'admin'];

export interface StaffState {
  user: User | null;
  isStaff: boolean;
  emailVerified: boolean;
  role: StaffRole | null;
  vehicleId: string | null;
}

export function subscribeStaff(cb: (s: StaffState) => void) {
  let generation = 0;
  const unsubscribe = onIdTokenChanged(auth, async (user) => {
    const currentGeneration = ++generation;
    if (!user || user.isAnonymous) {
      cb({ user, isStaff: false, emailVerified: false, role: null, vehicleId: null });
      return;
    }

    if (!user.emailVerified) {
      cb({ user, isStaff: true, emailVerified: false, role: null, vehicleId: null });
      return;
    }

    try {
      const context = await getMyStaffContext();
      if (currentGeneration !== generation || auth.currentUser?.uid !== user.uid) return;
      cb({
        user,
        isStaff: true,
        emailVerified: true,
        role: context.role,
        // Vehicle assignment is not part of canonical staff identity. Do not
        // trust a long-lived custom claim as a vehicle ownership assertion.
        vehicleId: null,
      });
    } catch {
      if (currentGeneration !== generation || auth.currentUser?.uid !== user.uid) return;
      // A failed canonical membership lookup removes all privileged UI state.
      cb({ user, isStaff: true, emailVerified: true, role: null, vehicleId: null });
    }
  });

  return () => {
    generation += 1;
    unsubscribe();
  };
}

export const staffSignIn = (email: string, pw: string) => signInWithEmailAndPassword(auth, email.trim(), pw);
export async function staffSignUp(email: string, pw: string) {
  const c = await createUserWithEmailAndPassword(auth, email.trim(), pw);
  await sendEmailVerification(c.user);
  return c;
}
export const staffSignOut = () => signOut(auth);
export const resendVerification = () => auth.currentUser && sendEmailVerification(auth.currentUser);
export const refreshClaims = () => auth.currentUser?.getIdToken(true);

async function callRoles(body: Record<string, unknown>) {
  if (!isSupabaseConfigured) {
    throw new Error('Backend services are not configured in this environment. Staff administration is unavailable in this demo.');
  }
  const u = auth.currentUser;
  if (!u || u.isAnonymous) throw new Error('Sign in with a staff account first.');
  if (!u.emailVerified) throw new Error('Verify your staff email before managing staff access.');
  const idToken = await u.getIdToken(true);
  const { data, error } = await supabase.functions.invoke('firebase-roles', { body: { ...body, idToken } });
  if (error) {
    let msg = error.message;
    try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg; } catch { /* keep */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export interface StaffUserRow { uid: string; email: string | null; emailVerified: boolean; role: StaffRole | null; vehicleId: string | null; disabled: boolean }

export const listStaff = (): Promise<{ users: StaffUserRow[] }> => callRoles({ action: 'list' });
export const createRoleChangeRequestId = () => crypto.randomUUID();

export const setStaffRole = (
  email: string,
  role: StaffRole | null,
  requestId: string,
  vehicleId?: string | null,
) => callRoles({
  action: 'setRole',
  email: email.trim(),
  role,
  requestId,
  vehicleId: vehicleId || null,
});
export const bootstrapAdmin = () => callRoles({ action: 'bootstrap' });
