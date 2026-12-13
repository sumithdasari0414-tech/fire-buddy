import { describe, expect, it, vi } from 'vitest';
import {
  FirebaseAdminIncidentSourceRepository,
} from '../../functions/src/firebaseAdminIncidentSourceRepository';
import type { AdminIncidentSourceFirestore } from '../../functions/src/firebaseAdminIncidentSourceRepository';

describe('Firebase Admin incident source repository', () => {
  it('merges legacy aliases, deduplicates documents, and rejects conflicting parent IDs', async () => {
    const spacedDocs: { id: string; data: () => unknown }[] = [
      { id: 'source-spaced', data: () => ({ 'incident id': 'incident-1', sourceName: 'A' }) },
      { id: 'source-conflict', data: () => ({ 'incident id': 'incident-1', incidentId: 'incident-2', sourceName: 'B' }) },
      { id: 'source-invalid', data: () => null },
    ];
    const camelDocs: { id: string; data: () => unknown }[] = [
      { id: 'source-spaced', data: () => ({ 'incident id': 'incident-1', sourceName: 'A' }) },
      { id: 'source-camel', data: () => ({ incidentId: 'incident-1', sourceName: 'C' }) },
      { id: 'source-conflict', data: () => ({ 'incident id': 'incident-1', incidentId: 'incident-2', sourceName: 'B' }) },
      { id: 'source-other', data: () => ({ incidentId: 'incident-2', sourceName: 'D' }) },
    ];
    const queryResults: Record<string, { docs: { id: string; data: () => unknown }[] }> = {
      'incident id': { docs: spacedDocs },
      incidentId: { docs: camelDocs },
    };
    const limits: number[] = [];
    const get = (field: string) => vi.fn(async () => queryResults[field]);
    const limit = (field: string) => vi.fn((count: number) => {
      limits.push(count);
      return { get: get(field) };
    });
    const where = vi.fn((field: string) => ({ limit: limit(field) }));
    const collection = vi.fn(() => ({ where }));
    const repository = new FirebaseAdminIncidentSourceRepository(
      { collection } as unknown as AdminIncidentSourceFirestore,
    );

    await expect(repository.findByIncidentId('incident-1')).resolves.toEqual([
      { id: 'source-spaced', data: { 'incident id': 'incident-1', sourceName: 'A' } },
      { id: 'source-camel', data: { incidentId: 'incident-1', sourceName: 'C' } },
    ]);
    expect(collection).toHaveBeenCalledWith('sources');
    expect(where).toHaveBeenCalledTimes(2);
    expect(limits).toEqual([20, 20]);
  });
});
