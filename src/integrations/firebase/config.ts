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

/**
 * Firebase must be explicitly configured per environment. Missing or partial
 * values resolve to a local-only demo project, never a hard-coded hosted project.
 */
export function resolveFirebaseRuntimeConfig(
  input: Partial<FirebaseOptions>,
  stagingBackendEnabled = false,
): FirebaseRuntimeConfig {
  const apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : '';
  const authDomain = typeof input.authDomain === 'string' ? input.authDomain.trim() : '';
  const projectId = typeof input.projectId === 'string' ? input.projectId.trim() : '';
  const appId = typeof input.appId === 'string' ? input.appId.trim() : '';
  const complete = Boolean(
    stagingBackendEnabled &&
    apiKey && authDomain && projectId && appId &&
    apiKey !== 'demo-placeholder-key' &&
    projectId !== 'demo-firebuddy-local' &&
    authDomain !== 'localhost' &&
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
