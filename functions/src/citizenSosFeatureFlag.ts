/** Explicit deployment gate for citizen SOS intake. Defaults to disabled. */
export function isCitizenSosIntakeEnabled(
  environment: Readonly<Record<string, string | undefined>>,
): boolean {
  return environment.FIREBUDDY_CITIZEN_SOS_INTAKE_ENABLED === 'true';
}

/** Explicit deployment gate for privileged incident and dispatch mutations. */
export function isOperationalCommandsEnabled(
  environment: Readonly<Record<string, string | undefined>>,
): boolean {
  return environment.FIREBUDDY_OPERATIONAL_COMMANDS_ENABLED === 'true';
}
