/** Pure deterministic identity for actor-scoped audit documents. */
export function auditDocumentId(event: { actorUid: string; requestId: string }): string {
  if (typeof event.actorUid !== 'string'
    || event.actorUid.length === 0
    || event.actorUid.length > 128
    || event.actorUid.trim() !== event.actorUid
    || event.actorUid.includes('/')
    || [...event.actorUid].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 31 || code >= 127 && code <= 159;
    })) {
    throw new Error('Audit actor UID is invalid.');
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(event.requestId)) {
    throw new Error('Audit request ID is invalid.');
  }
  return `${event.actorUid}_${event.requestId}`;
}
