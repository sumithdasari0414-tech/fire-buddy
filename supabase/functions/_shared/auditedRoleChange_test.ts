import { runAuditedRoleChange } from './auditedRoleChange.ts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const stages = ['intent', 'claims', 'revoke', 'audit-applied', 'mark-completed'] as const;

Deno.test('runs the full role-change workflow in strict order', async () => {
  const order: string[] = [];
  await runAuditedRoleChange({
    writeIntent: async () => { order.push('intent'); },
    applyClaims: async () => { order.push('claims'); },
    revokeTokens: async () => { order.push('revoke'); },
    writeApplied: async () => { order.push('audit-applied'); },
    markCompleted: async () => { order.push('mark-completed'); },
    markForReview: async () => { order.push('review'); },
  });
  assert(order.join(',') === stages.join(','), 'workflow must preserve the required order');
});

for (const failedStage of stages) {
  Deno.test(`marks request for review when ${failedStage} fails`, async () => {
    const order: string[] = [];
    let rejected = false;
    const step = (name: typeof stages[number]) => async () => {
      order.push(name);
      if (name === failedStage) throw new Error(`${name} failed`);
    };
    try {
      await runAuditedRoleChange({
        writeIntent: step('intent'),
        applyClaims: step('claims'),
        revokeTokens: step('revoke'),
        writeApplied: step('audit-applied'),
        markCompleted: step('mark-completed'),
        markForReview: async () => { order.push('review'); },
      });
    } catch { rejected = true; }
    assert(rejected, `${failedStage} failure must propagate`);
    assert(order.at(-1) === 'review', 'partial failure must attempt reconciliation marking');
    assert(!order.includes('mark-completed') || failedStage === 'mark-completed', 'completion must not occur after an earlier failure');
    const failedIndex = stages.indexOf(failedStage);
    assert(order.slice(0, failedIndex + 1).join(',') === stages.slice(0, failedIndex + 1).join(','), 'later workflow stages must not run after failure');
  });
}

Deno.test('preserves the original workflow error if reconciliation marking also fails', async () => {
  let observed = '';
  try {
    await runAuditedRoleChange({
      writeIntent: async () => { throw new Error('audit intent unavailable'); },
      applyClaims: async () => {},
      revokeTokens: async () => {},
      writeApplied: async () => {},
      markForReview: async () => { throw new Error('status update unavailable'); },
    });
  } catch (error) {
    observed = error instanceof Error ? error.message : '';
  }
  assert(observed === 'audit intent unavailable', 'reconciliation failure must not mask the original error');
});
