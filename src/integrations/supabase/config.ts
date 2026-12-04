export interface SupabaseRuntimeConfig {
  url: string;
  publishableKey: string;
  configured: boolean;
}

/**
 * Resolve browser-safe Supabase configuration.
 *
 * A local-only placeholder lets the non-operational demo render when no backend
 * is configured. Callers must check configured before invoking any backend API.
 */
export function resolveSupabaseRuntimeConfig(
  url: string | undefined,
  publishableKey: string | undefined,
  stagingBackendEnabled = false,
): SupabaseRuntimeConfig {
  const candidateUrl = typeof url === 'string' ? url.trim() : '';
  const candidateKey = typeof publishableKey === 'string' ? publishableKey.trim() : '';
  let validUrl = false;

  try {
    const parsed = new URL(candidateUrl);
    validUrl = parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname));
  } catch {
    validUrl = false;
  }

  const configured = stagingBackendEnabled && validUrl && candidateKey.length > 0;
  return {
    url: configured ? candidateUrl : 'http://127.0.0.1:54321',
    publishableKey: configured ? candidateKey : 'demo-placeholder-key',
    configured,
  };
}
