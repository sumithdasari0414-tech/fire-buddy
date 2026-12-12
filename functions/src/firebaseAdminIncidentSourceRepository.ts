import type { Firestore } from 'firebase-admin/firestore';

export interface IncidentSourceDocument {
  id: string;
  data: Record<string, unknown>;
}

export interface IncidentSourceRepository {
  findByIncidentId(incidentId: string): Promise<IncidentSourceDocument[]>;
}

/**
 * Reads at most twenty matching source records for an already-authorized
 * incident. Supports the two historical incident ID field conventions.
 */
export class FirebaseAdminIncidentSourceRepository implements IncidentSourceRepository {
  constructor(private readonly firestore: Firestore) {}

  async findByIncidentId(incidentId: string): Promise<IncidentSourceDocument[]> {
    const sources = this.firestore.collection('sources');
    const [spaced, camel] = await Promise.all([
      sources.where('incident id', '==', incidentId).limit(20).get(),
      sources.where('incidentId', '==', incidentId).limit(20).get(),
    ]);
    const seen = new Set<string>();
    const result: IncidentSourceDocument[] = [];
    for (let index = 0; index < 20 && result.length < 20; index += 1) {
      for (const document of [spaced.docs[index], camel.docs[index]]) {
        if (!document || seen.has(document.id) || result.length >= 20) continue;
        seen.add(document.id);
        result.push({ id: document.id, data: document.data() });
      }
    }
    return result;
  }
}
