import { describe, expect, it } from 'vitest';
import { resolveFirebaseRuntimeConfig } from '../integrations/firebase/config';

const validStagingConfig = {
  apiKey: 'environment-api-key',
  authDomain: 'fire-buddy-staging.firebaseapp.com',
  projectId: 'fire-buddy-staging',
  appId: '1:123456789:web:abcdef',
};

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

  it('accepts a complete staging config with a project-matched Auth domain', () => {
    const result = resolveFirebaseRuntimeConfig(validStagingConfig, true);
    expect(result.configured).toBe(true);
    expect(result.config.projectId).toBe('fire-buddy-staging');
    expect(result.config.apiKey).toBe('environment-api-key');
  });

  it('does not accept a complete hosted config without explicit staging opt-in', () => {
    const result = resolveFirebaseRuntimeConfig(validStagingConfig);
    expect(result.configured).toBe(false);
    expect(result.config.projectId).toBe('demo-firebuddy-local');
  });

  it('blocks the confirmed production Firebase project even with staging opt-in', () => {
    const result = resolveFirebaseRuntimeConfig({
      ...validStagingConfig,
      authDomain: 'fire-buddy-f33c5.firebaseapp.com',
      projectId: 'fire-buddy-f33c5',
    }, true);
    expect(result.configured).toBe(false);
    expect(result.config.projectId).toBe('demo-firebuddy-local');
  });

  it('rejects an Auth domain that does not match the configured project', () => {
    const result = resolveFirebaseRuntimeConfig({
      ...validStagingConfig,
      authDomain: 'different-project.firebaseapp.com',
    }, true);
    expect(result.configured).toBe(false);
  });

  it('does not accept demo placeholders as hosted configuration', () => {
    const result = resolveFirebaseRuntimeConfig({
      apiKey: 'demo-placeholder-key',
      authDomain: 'localhost',
      projectId: 'demo-firebuddy-local',
      appId: '1:000000000000:web:demo-placeholder',
    }, true);
    expect(result.configured).toBe(false);
  });
});
