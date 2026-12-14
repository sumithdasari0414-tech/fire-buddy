import { STAFF_ROLES, type StaffRole } from './staffAuthorizationPolicy.ts';

export interface EdgeFunctionPolicy {
  allowedRoles: readonly StaffRole[];
  maxPerMinute: number;
}

/** Central, reviewable policy for every Firebase-authenticated Supabase Edge endpoint. */
export const EDGE_FUNCTION_POLICIES = {
  'compute-route': { allowedRoles: STAFF_ROLES, maxPerMinute: 30 },
  'route-matrix': { allowedRoles: STAFF_ROLES, maxPerMinute: 12 },
  'nearby-emergency-services': { allowedRoles: STAFF_ROLES, maxPerMinute: 12 },
  'fetch-firms-fires': { allowedRoles: ['dispatcher', 'admin'], maxPerMinute: 4 },
  'translate-ui': { allowedRoles: STAFF_ROLES, maxPerMinute: 10 },
} as const satisfies Record<string, EdgeFunctionPolicy>;

export function getEdgeFunctionPolicy(name: string): EdgeFunctionPolicy | null {
  if (!Object.hasOwn(EDGE_FUNCTION_POLICIES, name)) return null;
  return EDGE_FUNCTION_POLICIES[name as keyof typeof EDGE_FUNCTION_POLICIES];
}
