/**
 * Firebase Admin Firestore transaction adapter for atomic mutation + audit.
 *
 * The caller must authenticate, resolve canonical membership and resource
 * scope, and authorize before invoking this function. The mutation callback
 * must complete all transaction reads before issuing writes. The audit record
 * is created in the same transaction; a replay cannot overwrite an existing
 * audit entry because Transaction.create rejects an existing document.
 */
import {
  FieldValue,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import type { ServerAuditEvent } from './serverAudit';
import { auditDocumentId } from './auditIdentity';

export type FirebaseTransactionMutation<Result> = (
  transaction: Transaction,
) => Promise<Result>;

export async function commitFirebaseMutationWithAudit<Result>(input: {
  firestore: Firestore;
  applyMutation: FirebaseTransactionMutation<Result>;
  auditEvent: ServerAuditEvent;
}): Promise<Result> {
  const auditRef = input.firestore
    .collection('auditLogs')
    .doc(auditDocumentId(input.auditEvent));

  return input.firestore.runTransaction(async (transaction) => {
    const result = await input.applyMutation(transaction);
    transaction.create(auditRef, {
      ...input.auditEvent,
      createdAt: FieldValue.serverTimestamp(),
    });
    return result;
  });
}
