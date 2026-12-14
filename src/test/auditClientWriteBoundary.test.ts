import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/firebase/client', () => ({
  db: {},
  isFirebaseConfigured: true,
}));
vi.mock('firebase/firestore', () => ({
  Timestamp: class Timestamp {},
  collection: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
}));

import { writeAuditLog } from '@/integrations/firebase/audit';

describe('client audit-write boundary', () => {
  beforeEach(() => vi.clearAllMocks());

  it('rejects browser-side audit writes instead of reporting false success', async () => {
    await expect(writeAuditLog({
      action: 'synthetic.test',
      actor: 'synthetic-user',
      entityType: 'incident',
      entityId: 'synthetic-incident',
      detail: 'Synthetic event only',
    })).rejects.toThrow('trusted server-side audit service');
  });
});
