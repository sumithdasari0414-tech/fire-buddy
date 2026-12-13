/**
 * Hard stop for write paths that would alter emergency-response operations.
 *
 * FireBuddy is maintained as a non-operational demonstration prototype.
 * Removing this guard requires a separate, independently reviewed safety,
 * security, privacy and operational approval; do not make it configurable
 * through a public client-side environment variable.
 */
export function assertOperationalWritesUnavailable(): never {
  throw new Error(
    'Operational incident, dispatch, and responder updates are disabled in this non-operational demonstration.',
  );
}
