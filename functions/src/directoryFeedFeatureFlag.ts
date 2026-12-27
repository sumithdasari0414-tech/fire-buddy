/** Directory endpoints remain disabled unless an approved staging deployment opts in explicitly. */
export function areDirectoryFeedsEnabled(env: Record<string, string | undefined>): boolean {
  return env.FIREBUDDY_DIRECTORY_FEEDS_ENABLED === 'true'
    && env.FIREBUDDY_BACKEND_ENV === 'staging';
}
