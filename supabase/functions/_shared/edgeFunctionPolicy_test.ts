import { EDGE_FUNCTION_POLICIES, getEdgeFunctionPolicy } from './edgeFunctionPolicy.ts';
import { STAFF_ROLES } from './staffAuthorizationPolicy.ts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test('every registered Edge endpoint has a positive bounded quota', () => {
  for (const [name, policy] of Object.entries(EDGE_FUNCTION_POLICIES)) {
    assert(policy.maxPerMinute > 0 && policy.maxPerMinute <= 30, `${name} quota must be bounded`);
    assert(policy.allowedRoles.length > 0, `${name} must have an explicit role allowlist`);
    for (const role of policy.allowedRoles) {
      assert(STAFF_ROLES.includes(role), `${name} contains an unsupported role`);
    }
  }
});

Deno.test('high-impact FIRMS fire-data endpoint is restricted to dispatchers and admins', () => {
  const policy = getEdgeFunctionPolicy('fetch-firms-fires');
  assert(policy !== null, 'FIRMS endpoint policy must exist');
  assert(policy.allowedRoles.join(',') === 'dispatcher,admin', 'FIRMS endpoint must reject viewer and responder roles');
  assert(policy.maxPerMinute === 4, 'FIRMS endpoint must retain its conservative quota');
});

Deno.test('other registered endpoints use explicit supported staff roles', () => {
  for (const name of ['compute-route', 'route-matrix', 'nearby-emergency-services', 'translate-ui']) {
    const policy = getEdgeFunctionPolicy(name);
    assert(policy !== null, `${name} policy must exist`);
    assert(policy.allowedRoles.join(',') === STAFF_ROLES.join(','), `${name} role policy must be explicit`);
  }
});

Deno.test('unknown endpoints fail closed without a policy', () => {
  assert(getEdgeFunctionPolicy('unregistered-function') === null, 'unknown endpoint must not inherit a permissive default');
});
