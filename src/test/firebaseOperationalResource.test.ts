import { describe, expect, it } from 'vitest';
import {
  resolveOperationalResourceScope,
  type OperationalResourceRepository,
} from '../../functions/src/operationalResource';

function repository(document: { id: string; data: unknown } | null): OperationalResourceRepository {
  return { findById: async () => document };
}

describe('resolveOperationalResourceScope', () => {
  it('resolves an incident scope from its server-read ownership fields', async () => {
    await expect(resolveOperationalResourceScope('incidents', 'incident-1',
      repository({ id: 'incident-1', data: { organizationId: 'org-1', stationId: 'station-2' } })))
      .resolves.toEqual({
        found: true, collection: 'incidents', resourceId: 'incident-1',
        organizationId: 'org-1', stationId: 'station-2',
        data: { organizationId: 'org-1', stationId: 'station-2' },
      });
  });

  it('uses the station document ID as station scope', async () => {
    await expect(resolveOperationalResourceScope('stations', 'station-2',
      repository({ id: 'station-2', data: { organizationId: 'org-1', name: 'Station 2' } })))
      .resolves.toMatchObject({ found: true, organizationId: 'org-1', stationId: 'station-2' });
  });

  it('rejects unknown collections and malformed IDs', async () => {
    expect((await resolveOperationalResourceScope('staff', 'uid-1', repository(null))).found).toBe(false);
    expect((await resolveOperationalResourceScope('incidents', '../secret', repository(null))).found).toBe(false);
    expect((await resolveOperationalResourceScope('incidents', '  ', repository(null))).found).toBe(false);
  });

  it('fails closed for missing documents and legacy records without explicit scope', async () => {
    expect(await resolveOperationalResourceScope('incidents', 'missing', repository(null)))
      .toEqual({ found: false, reason: 'resource_not_found' });
    expect(await resolveOperationalResourceScope('incidents', 'legacy',
      repository({ id: 'legacy', data: { title: 'Legacy record', city: 'Example' } })))
      .toEqual({ found: false, reason: 'resource_document_invalid' });
  });

  it('rejects malformed ownership and mismatched document identity', async () => {
    expect(await resolveOperationalResourceScope('vehicles', 'vehicle-1',
      repository({ id: 'vehicle-1', data: { organizationId: 'org-1' } })))
      .toEqual({ found: false, reason: 'resource_document_invalid' });
    expect(await resolveOperationalResourceScope('incidents', 'incident-1',
      repository({ id: 'other-id', data: { organizationId: 'org-1', stationId: 'station-1' } })))
      .toEqual({ found: false, reason: 'resource_document_invalid' });
  });

  it('does not infer scope from client-provided values or display labels', async () => {
    const result = await resolveOperationalResourceScope('incidents', 'incident-1',
      repository({ id: 'incident-1', data: { stationName: 'Station 4', city: 'Example' } }));
    expect(result).toEqual({ found: false, reason: 'resource_document_invalid' });
  });


  it('rejects resource IDs and ownership scope IDs containing separators or control characters', async () => {
    for (const resourceId of ['incident/other', 'incident' + String.fromCharCode(10) + 'other', 'incident' + String.fromCharCode(0) + 'other', 'incident' + String.fromCharCode(133) + 'other']) {
      expect(await resolveOperationalResourceScope('incidents', resourceId, repository(null)))
        .toEqual({ found: false, reason: 'resource_id_invalid' });
    }
    for (const organizationId of ['org/other', 'org' + String.fromCharCode(10) + 'other', 'org' + String.fromCharCode(133) + 'other', 'o'.repeat(161)]) {
      expect(await resolveOperationalResourceScope('incidents', 'incident-1',
        repository({ id: 'incident-1', data: { organizationId, stationId: 'station-1' } })))
        .toEqual({ found: false, reason: 'resource_document_invalid' });
    }
    for (const stationId of ['station/other', 'station' + String.fromCharCode(10) + 'other', 'station' + String.fromCharCode(133) + 'other']) {
      expect(await resolveOperationalResourceScope('incidents', 'incident-1',
        repository({ id: 'incident-1', data: { organizationId: 'org-1', stationId } })))
        .toEqual({ found: false, reason: 'resource_document_invalid' });
    }
  });

  it('fails closed when the repository lookup throws', async () => {
    const broken: OperationalResourceRepository = { findById: async () => { throw new Error('private db error'); } };
    expect(await resolveOperationalResourceScope('alerts', 'alert-1', broken))
      .toEqual({ found: false, reason: 'resource_lookup_failed' });
  });
});
