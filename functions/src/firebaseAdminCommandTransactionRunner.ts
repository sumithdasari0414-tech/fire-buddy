/**
 * Firebase Admin Firestore transaction adapter for server-only command code.
 * Not exported as a callable and not enabled in the deployed Functions index.
 */
import type { Firestore, DocumentData } from 'firebase-admin/firestore';
import type { CommandTransaction, CommandTransactionRunner } from './transactionalOperationalCommands';

export class FirebaseAdminCommandTransactionRunner implements CommandTransactionRunner {
  constructor(private readonly firestore: Firestore) {}

  runTransaction<T>(work: (transaction: CommandTransaction) => Promise<T>): Promise<T> {
    return this.firestore.runTransaction(async (transaction) => {
      const port: CommandTransaction = {
        get: async (path) => {
          const segments = path.split('/');
          if (segments.length < 2 || segments.length % 2 !== 0 || segments.some((segment) => !segment)) {
            throw new Error('Invalid document path.');
          }
          const snapshot = await transaction.get(this.firestore.doc(path));
          if (!snapshot.exists) return null;
          const data = snapshot.data() as DocumentData | undefined;
          return data && typeof data === 'object' ? data as Record<string, unknown> : null;
        },
        findStaffMembershipsByUid: async (uid) => {
          const snapshot = await transaction.get(
            this.firestore.collectionGroup('staff').where('uid', '==', uid).limit(2),
          );
          return snapshot.docs.map((document) => ({
            path: document.ref.path,
            data: document.data() as Record<string, unknown>,
          }));
        },
        create: (path, value) => {
          const segments = path.split('/');
          if (segments.length < 2 || segments.length % 2 !== 0 || segments.some((segment) => !segment)) {
            throw new Error('Invalid document path.');
          }
          transaction.create(this.firestore.doc(path), value as DocumentData);
        },
        update: (path, patch) => {
          const segments = path.split('/');
          if (segments.length < 2 || segments.length % 2 !== 0 || segments.some((segment) => !segment)) {
            throw new Error('Invalid document path.');
          }
          transaction.update(this.firestore.doc(path), patch as DocumentData);
        },
      };
      return work(port);
    });
  }
}
