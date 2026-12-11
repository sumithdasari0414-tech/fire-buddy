/**
 * Transaction contract for coupling an operational mutation to its audit.
 *
 * A production adapter must implement runTransaction with the Firebase Admin
 * Firestore transaction API and both callbacks must use that same transaction.
 * This helper intentionally does not perform external side effects.
 */
import type { ServerAuditEvent } from './serverAudit';

export interface AtomicTransactionRunner<Transaction> {
  runTransaction<Result>(
    operation: (transaction: Transaction) => Promise<Result>,
  ): Promise<Result>;
}

export async function commitMutationWithAudit<Transaction, Result>(input: {
  runner: AtomicTransactionRunner<Transaction>;
  applyMutation: (transaction: Transaction) => Promise<Result>;
  appendAudit: (transaction: Transaction, event: ServerAuditEvent) => Promise<void>;
  auditEvent: ServerAuditEvent;
}): Promise<Result> {
  return input.runner.runTransaction(async (transaction) => {
    const result = await input.applyMutation(transaction);
    await input.appendAudit(transaction, input.auditEvent);
    return result;
  });
}
