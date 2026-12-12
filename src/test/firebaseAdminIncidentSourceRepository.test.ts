import { describe, expect, it, vi } from 'vitest';
import {
  FirebaseAdminIncidentSourceRepository,
} from '../../functions/src/firebaseAdminIncidentSourceRepository';

function snapshot(ids: string[]) {
  return {
    docs: ids.map((id) => ({
      id,
      data: () => ({ sourceName: id }),
    })),
  };
}

describe('Firebase Admin incident source repository', () => {
  it('queries both legacy link fields, interleaves results and deduplicates document IDs', async () => {
    const spacedGet = vi.fn().mockResolvedValue(snapshot(['source-a', 'source-b']));
    const camelGet = vi.fn().mockResolvedValue(snapshot(['source-b', 'source-c']));
    const spacedLimit = vi.fn().mockReturnValue({ get: spacedGet });
    const camelLimit = vi.fn().mockReturnValue({ get: camelGet });
    const where = vi.fn()
      .mockReturnValueOnce({ limit: spacedLimit })
      .mockReturnValueOnce({ limit: camelLimit });
    const collection = vi.fn().mockReturnValue({ where });
    const firestore = { collection } as unknown as ConstructorParameters<
      typeof FirebaseAdminIncidentSourceRepository
    >[0];

    const repository = new FirebaseAdminIncidentSourceRepository(firestore);
    const result = await repository.findByIncidentId('incident-1');

    expect(collection).toHaveBeenCalledWith('sources');
    expect(where).toHaveBeenNthCalledWith(1, 'incident id', '==', 'incident-1');
    expect(where).toHaveBeenNthCalledWith(2, 'incidentId', '==', 'incident-1');
    expect(spacedLimit).toHaveBeenCalledWith(20);
    expect(camelLimit).toHaveBeenCalledWith(20);
    expect(result.map((item) => item.id)).toEqual(['source-a', 'source-b', 'source-c']);
  });

  it('propagates repository query failures to the callable boundary', async () => {
    const where = vi.fn().mockReturnValue({
      limit: vi.fn().mockReturnValue({
        get: vi.fn().mockRejectedValue(new Error('synthetic query failure')),
      }),
    });
    const repository = new FirebaseAdminIncidentSourceRepository({
      collection: vi.fn().mockReturnValue({ where }),
    } as unknown as ConstructorParameters<typeof FirebaseAdminIncidentSourceRepository>[0]);

    await expect(repository.findByIncidentId('incident-1')).rejects.toThrow('synthetic query failure');
  });
});
