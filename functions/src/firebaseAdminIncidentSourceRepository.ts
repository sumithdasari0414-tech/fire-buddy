interface AdminIncidentSourceQueryDocument {
  id: string;
  data(): unknown;
}
interface AdminIncidentSourceQuerySnapshot {
  docs: readonly AdminIncidentSourceQueryDocument[];
}
interface AdminIncidentSourceQuery {
  where(field: 'incident id' | 'incidentId', operator: '==', value: string): AdminIncidentSourceQuery;
  limit(count: number): AdminIncidentSourceQuery;
  get(): Promise<AdminIncidentSourceQuerySnapshot>;
}
export interface AdminIncidentSourceFirestore {
  collection(collectionId: 'sources'): AdminIncidentSourceQuery;
}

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
  constructor(private readonly firestore: AdminIncidentSourceFirestore) {}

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
        const rawData = document.data();
        if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) continue;
        const data = rawData as Record<string, unknown>;
        const hasSpacedId = data['incident id'] !== undefined && data['incident id'] !== null;
        const hasCamelId = data.incidentId !== undefined && data.incidentId !== null;
        // Historical aliases must agree. A record with contradictory parent
        // IDs is ambiguous and must not be exposed under either incident.
        if ((!hasSpacedId && !hasCamelId)
          || (hasSpacedId && data['incident id'] !== incidentId)
          || (hasCamelId && data.incidentId !== incidentId)) continue;
        seen.add(document.id);
        result.push({ id: document.id, data });
      }
    }
    return result;
  }
}
