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
          const [collection, id, extra] = path.split('/');
          if (!collection || !id || extra) throw new Error('Invalid document path.');
          const snapshot = await transaction.get(this.firestore.collection(collection).doc(id));
          if (!snapshot.exists) return null;
          const data = snapshot.data() as DocumentData | undefined;
          return data && typeof data === 'object' ? data as Record<string, unknown> : null;
        },
        create: (path, value) => {
          const [collection, id, extra] = path.split('/');
          if (!collection || !id || extra) throw new Error('Invalid document path.');
          transaction.create(this.firestore.collection(collection).doc(id), value as DocumentData);
        },
        update: (path, patch) => {
          const [collection, id, extra] = path.split('/');
          if (!collection || !id || extra) throw new Error('Invalid document path.');
          transaction.update(this.firestore.collection(collection).doc(id), patch as DocumentData);
        },
      };
      return work(port);
    });
  }
}
