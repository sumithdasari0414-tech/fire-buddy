import { runAuditedRoleChange } from './auditedRoleChange.ts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test('writes intent before claims, revokes tokens, then records completion', async () => {
  const order: string[] = [];
  await runAuditedRoleChange({
    writeIntent: async () => { order.push('intent'); },
    applyClaims: async () => { order.push('claims'); },
    revokeTokens: async () => { order.push('revoke'); },
    writeApplied: async () => { order.push('applied'); },
  });
  assert(order.join(',') === 'intent,claims,revoke,applied', 'role change order is incorrect');
});

Deno.test('does not change claims when the intent audit write fails', async () => {
  let claimsChanged = false;
  let completionWritten = false;
  let rejected = false;
  try {
    await runAuditedRoleChange({
      writeIntent: async () => { throw new Error('audit unavailable'); },
      applyClaims: async () => { claimsChanged = true; },
      revokeTokens: async () => {},
      writeApplied: async () => { completionWritten = true; },
    });
  } catch { rejected = true; }
  assert(rejected, 'intent failure must propagate');
  assert(!claimsChanged, 'claims must not change without a durable intent');
  assert(!completionWritten, 'completion must not be recorded');
});

Deno.test('leaves an intent-only reconciliation signal when claim update fails', async () => {
  const order: string[] = [];
  let rejected = false;
  try {
    await runAuditedRoleChange({
      writeIntent: async () => { order.push('intent'); },
      applyClaims: async () => { order.push('claims'); throw new Error('auth unavailable'); },
      revokeTokens: async () => { order.push('revoke'); },
      writeApplied: async () => { order.push('applied'); },
    });
  } catch { rejected = true; }
  assert(rejected, 'claim failure must propagate');
  assert(order.join(',') === 'intent,claims', 'no later steps may run after claim failure');
});

Deno.test('does not report completion if token revocation fails', async () => {
  const order: string[] = [];
  let rejected = false;
  try {
    await runAuditedRoleChange({
      writeIntent: async () => { order.push('intent'); },
      applyClaims: async () => { order.push('claims'); },
      revokeTokens: async () => { order.push('revoke'); throw new Error('revoke failed'); },
      writeApplied: async () => { order.push('applied'); },
    });
  } catch { rejected = true; }
  assert(rejected, 'revocation failure must propagate');
  assert(order.join(',') === 'intent,claims,revoke', 'completion must not be written before revocation');
});
