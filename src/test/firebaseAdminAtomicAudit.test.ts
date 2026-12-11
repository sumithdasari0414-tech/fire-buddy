import { describe, expect, it } from 'vitest';
import { auditDocumentId } from '../../functions/src/firebaseAdminAtomicAudit';

describe('auditDocumentId', () => {
  it('creates a deterministic actor-scoped ID for idempotent audit writes', () => {
    expect(auditDocumentId({
      actorUid: 'staff-1',
      requestId: '123e4567-e89b-42d3-a456-426614174000',
    })).toBe('staff-1_123e4567-e89b-42d3-a456-426614174000');
  });

  it('rejects malformed actor IDs and request IDs', () => {
    expect(() => auditDocumentId({
      actorUid: 'bad/uid',
      requestId: '123e4567-e89b-42d3-a456-426614174000',
    })).toThrow();
    expect(() => auditDocumentId({
      actorUid: 'staff-1',
      requestId: 'not-a-uuid',
    })).toThrow();
  });
});
