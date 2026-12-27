/**
 * Browser-side automatic station assignment is intentionally disabled.
 *
 * A nearest-station calculation is only a recommendation. Creating a station
 * alert or assigning an incident requires an authorized server-side workflow
 * and an approved routing policy. Do not add Firestore writes to this hook.
 */
export function useStationAssignment(): void {
  // Intentionally no-op. This legacy hook remains to avoid breaking imports
  // while callers are migrated away from automatic client-side assignment.
}
