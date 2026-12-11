/** Pure deterministic identity for actor-scoped audit documents. */
export function auditDocumentId(event: { actorUid: string; requestId: string }): string {
  if (!event.actorUid || event.actorUid.includes('/')) {
    throw new Error('Audit actor UID is invalid.');
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(event.requestId)) {
    throw new Error('Audit request ID is invalid.');
  }
  return `${event.actorUid}_${event.requestId}`;
}
