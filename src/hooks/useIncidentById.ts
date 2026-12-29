import { useEffect, useState } from 'react';
import { doc, getDocFromServer } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/integrations/firebase/client';
import { mapFirestoreIncident } from '@/integrations/firebase/incidents';
import type { Incident } from '@/data/mockData';

export function useIncidentById(id: string | undefined) {
  const [result, setResult] = useState<{ id: string; incident: Incident | null; failed: boolean } | null>(null);
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    if (!isFirebaseConfigured || id.includes('/')) {
      setResult({ id, incident: null, failed: true });
      return;
    }
    getDocFromServer(doc(db, 'incidents', id)).then(snapshot => {
      if (!cancelled) setResult({
        id, incident: snapshot.exists() ? mapFirestoreIncident({ ...snapshot.data(), id: snapshot.id }) : null, failed: false,
      });
    }).catch(() => { if (!cancelled) setResult({ id, incident: null, failed: true }); });
    return () => { cancelled = true; };
  }, [id]);
  return { incident: result && result.id === id ? result.incident : null, loading: !!id && result?.id !== id, failed: !!result && result.id === id && result.failed };
}
