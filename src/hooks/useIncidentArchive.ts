import { useCallback, useRef, useState } from 'react';
import {
  collection, documentId, getDocsFromServer, limit, orderBy, query, startAfter,
  type DocumentData, type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/integrations/firebase/client';
import { mapFirestoreIncident } from '@/integrations/firebase/incidents';
import type { Incident } from '@/data/mockData';

const PAGE_SIZE = 50;

// Archive pages are snapshots ordered by document ID. The live dashboard feed remains separate.
export function useIncidentArchive() {
  const [records, setRecords] = useState<Incident[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cursor = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const generation = useRef(0);
  const busy = useRef(false);

  const reset = useCallback(() => {
    generation.current += 1;
    cursor.current = null;
    busy.current = false;
    setRecords(null);
    setHasMore(false);
    setLoading(false);
    setError(null);
  }, []);

  const loadPage = useCallback(async () => {
    if (busy.current) return;
    if (!isFirebaseConfigured) { setError('The incident archive is not connected.'); return; }
    const request = generation.current;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const constraints = cursor.current
        ? [orderBy(documentId()), startAfter(cursor.current), limit(PAGE_SIZE + 1)]
        : [orderBy(documentId()), limit(PAGE_SIZE + 1)];
      const snapshot = await getDocsFromServer(query(collection(db, 'incidents'), ...constraints));
      if (request !== generation.current) return;
      const docs = snapshot.docs.slice(0, PAGE_SIZE);
      const next = docs.map(doc => mapFirestoreIncident({ ...doc.data(), id: doc.id }));
      cursor.current = docs[docs.length - 1] ?? null;
      setRecords(previous => previous ? [...previous, ...next] : next);
      setHasMore(snapshot.docs.length > PAGE_SIZE);
    } catch {
      if (request === generation.current) setError('Could not load the archive. Check the connection and try again.');
    } finally {
      if (request === generation.current) { busy.current = false; setLoading(false); }
    }
  }, []);

  return { records, hasMore, loading, error, loadPage, reset };
}
