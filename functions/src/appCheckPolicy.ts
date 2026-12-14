/**
 * App Check is mandatory for deployed callable functions.
 * Only the Firebase Emulator's explicit marker disables enforcement.
 */
export function shouldEnforceAppCheck(environment: Record<string, string | undefined>): boolean {
  return environment.FUNCTIONS_EMULATOR !== 'true';
}
