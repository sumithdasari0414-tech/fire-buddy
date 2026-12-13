import { describe, expect, it } from 'vitest';
import { auditDocumentId } from '../../functions/src/auditIdentity';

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
  it('rejects blank, padded, overlong and control-character actor IDs', () => {
    const requestId = '123e4567-e89b-42d3-a456-426614174000';
    for (const actorUid of ['', ' ', ' staff-1', 'staff-1 ', 'x'.repeat(129), 'staff\n1', 'staff\u0000id', 'staff\u0085id']) {
      expect(() => auditDocumentId({ actorUid, requestId })).toThrow(/actor UID is invalid/);
    }
  });

  it('accepts the maximum bounded actor UID length', () => {
    expect(auditDocumentId({
      actorUid: 'u'.repeat(128),
      requestId: '123e4567-e89b-42d3-a456-426614174000',
    })).toBe(`${'u'.repeat(128)}_123e4567-e89b-42d3-a456-426614174000`);
  });

  it('rejects UUID versions and variants outside the accepted UUID format', () => {
    for (const requestId of [
      '00000000-0000-0000-0000-000000000000',
      '123e4567-e89b-42d3-7456-426614174000',
      '123e4567-e89b-42d3-a456-42661417400z',
    ]) {
      expect(() => auditDocumentId({ actorUid: 'staff-1', requestId })).toThrow(/request ID is invalid/);
    }
  });

});
