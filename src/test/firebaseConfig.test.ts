import { describe, expect, it } from 'vitest';
import { resolveFirebaseRuntimeConfig } from '../integrations/firebase/config';

describe('resolveFirebaseRuntimeConfig', () => {
  it('uses the isolated local demo project when configuration is absent', () => {
    expect(resolveFirebaseRuntimeConfig({})).toEqual({
      config: {
        apiKey: 'demo-placeholder-key',
        authDomain: 'localhost',
        projectId: 'demo-firebuddy-local',
        appId: '1:000000000000:web:demo-placeholder',
        messagingSenderId: '000000000000',
      },
      configured: false,
    });
  });

  it('rejects partial configuration instead of mixing hosted and demo values', () => {
    const result = resolveFirebaseRuntimeConfig({
      apiKey: 'public-api-key',
      authDomain: 'fire-buddy.firebaseapp.com',
      projectId: 'fire-buddy',
    });
    expect(result.config.projectId).toBe('demo-firebuddy-local');
    expect(result.configured).toBe(false);
  });

  it('accepts a complete environment-specific Firebase web config', () => {
    const result = resolveFirebaseRuntimeConfig({
      apiKey: 'environment-api-key',
      authDomain: 'fire-buddy-staging.firebaseapp.com',
      projectId: 'fire-buddy-staging',
      appId: '1:123456789:web:abcdef',
      storageBucket: 'fire-buddy-staging.appspot.com',
      messagingSenderId: '123456789',
    }, true);
    expect(result.configured).toBe(true);
    expect(result.config.projectId).toBe('fire-buddy-staging');
    expect(result.config.apiKey).toBe('environment-api-key');
  });

  it('does not accept a complete hosted config without explicit staging opt-in', () => {
    const result = resolveFirebaseRuntimeConfig({
      apiKey: 'environment-api-key',
      authDomain: 'fire-buddy-staging.firebaseapp.com',
      projectId: 'fire-buddy-staging',
      appId: '1:123456789:web:abcdef',
    });
    expect(result.configured).toBe(false);
    expect(result.config.projectId).toBe('demo-firebuddy-local');
  });

  it('does not accept the demo placeholder as hosted configuration', () => {
    const result = resolveFirebaseRuntimeConfig({
      apiKey: 'demo-placeholder-key',
      authDomain: 'localhost',
      projectId: 'demo-firebuddy-local',
      appId: '1:000000000000:web:demo-placeholder',
    });
    expect(result.configured).toBe(false);
  });
});
