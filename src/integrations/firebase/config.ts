import type { FirebaseOptions } from 'firebase/app';

export interface FirebaseRuntimeConfig {
  config: FirebaseOptions;
  configured: boolean;
}

const DEMO_CONFIG: FirebaseOptions = {
  apiKey: 'demo-placeholder-key',
  authDomain: 'localhost',
  projectId: 'demo-firebuddy-local',
  appId: '1:000000000000:web:demo-placeholder',
  messagingSenderId: '000000000000',
};

// The only currently confirmed FireBuddy Firebase project is production.
// It must never be enabled by a browser staging build.
const BLOCKED_PRODUCTION_PROJECT_IDS = new Set(['fire-buddy-f33c5']);

function isSafeStagingAuthDomain(authDomain: string, projectId: string): boolean {
  return authDomain === `${projectId}.firebaseapp.com`
    || authDomain === `${projectId}.web.app`;
}

/**
 * Firebase must be explicitly configured per environment. Missing, partial,
 * mismatched, or production-targeted values resolve to a local-only demo
 * project. A staging flag is not permission to target production.
 */
export function resolveFirebaseRuntimeConfig(
  input: Partial<FirebaseOptions>,
  stagingBackendEnabled = false,
): FirebaseRuntimeConfig {
  const apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : '';
  const authDomain = typeof input.authDomain === 'string' ? input.authDomain.trim().toLowerCase() : '';
  const projectId = typeof input.projectId === 'string' ? input.projectId.trim() : '';
  const appId = typeof input.appId === 'string' ? input.appId.trim() : '';
  const complete = Boolean(
    stagingBackendEnabled &&
    apiKey && authDomain && projectId && appId &&
    apiKey !== 'demo-placeholder-key' &&
    projectId !== 'demo-firebuddy-local' &&
    !BLOCKED_PRODUCTION_PROJECT_IDS.has(projectId) &&
    authDomain !== 'localhost' &&
    isSafeStagingAuthDomain(authDomain, projectId) &&
    appId !== '1:000000000000:web:demo-placeholder'
  );

  if (!complete) return { config: DEMO_CONFIG, configured: false };

  return {
    config: {
      apiKey,
      authDomain,
      projectId,
      appId,
      ...(input.storageBucket ? { storageBucket: input.storageBucket } : {}),
      ...(input.messagingSenderId ? { messagingSenderId: input.messagingSenderId } : {}),
      ...(input.measurementId ? { measurementId: input.measurementId } : {}),
    },
    configured: true,
  };
}
