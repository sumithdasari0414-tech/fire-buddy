export interface SupabaseRuntimeConfig {
  url: string;
  publishableKey: string;
  configured: boolean;
}

function isLoopback(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

/**
 * Resolve browser-safe Supabase configuration.
 *
 * Hosted staging requires an explicit project reference that matches the
 * project subdomain in the URL. Local Supabase may use loopback without a
 * hosted project reference. Never infer a deployment target from config.toml.
 */
export function resolveSupabaseRuntimeConfig(
  url: string | undefined,
  publishableKey: string | undefined,
  stagingBackendEnabled = false,
  expectedProjectRef?: string,
): SupabaseRuntimeConfig {
  const candidateUrl = typeof url === 'string' ? url.trim() : '';
  const candidateKey = typeof publishableKey === 'string' ? publishableKey.trim() : '';
  const expectedRef = typeof expectedProjectRef === 'string' ? expectedProjectRef.trim() : '';
  let validUrl = false;
  let projectRefMatches = false;

  try {
    const parsed = new URL(candidateUrl);
    const loopback = parsed.protocol === 'http:' && isLoopback(parsed.hostname);
    const hostedSupabase = parsed.protocol === 'https:' && parsed.hostname.endsWith('.supabase.co');
    validUrl = loopback || hostedSupabase;
    if (loopback) projectRefMatches = true;
    if (hostedSupabase && /^[a-z0-9]{20}$/.test(expectedRef)) {
      projectRefMatches = parsed.hostname === `${expectedRef}.supabase.co`;
    }
  } catch {
    validUrl = false;
  }

  const configured = stagingBackendEnabled && validUrl && projectRefMatches && candidateKey.length > 0;
  return {
    url: configured ? candidateUrl : 'http://127.0.0.1:54321',
    publishableKey: configured ? candidateKey : 'demo-placeholder-key',
    configured,
  };
}
