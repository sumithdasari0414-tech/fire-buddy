/** Explicit deployment gate for citizen SOS intake. Defaults to disabled. */
export function isCitizenSosIntakeEnabled(
  environment: Readonly<Record<string, string | undefined>>,
): boolean {
  return environment.FIREBUDDY_CITIZEN_SOS_INTAKE_ENABLED === 'true';
}
