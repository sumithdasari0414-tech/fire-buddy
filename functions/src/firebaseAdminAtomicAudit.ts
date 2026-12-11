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

export type FirebaseTransactionMutation<Result> = (
  transaction: Transaction,
) => Promise<Result>;

export function auditDocumentId(event: Pick<ServerAuditEvent, 'actorUid' | 'requestId'>): string {
  if (!event.actorUid || event.actorUid.includes('/')) {
    throw new Error('Audit actor UID is invalid.');
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(event.requestId)) {
    throw new Error('Audit request ID is invalid.');
  }
  return `${event.actorUid}_${event.requestId}`;
}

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
