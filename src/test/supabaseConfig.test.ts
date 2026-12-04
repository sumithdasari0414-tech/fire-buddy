import { describe, expect, it } from 'vitest';
import { resolveSupabaseRuntimeConfig } from '../integrations/supabase/config';

describe('resolveSupabaseRuntimeConfig', () => {
  it('uses a loopback-only placeholder when configuration is absent', () => {
    expect(resolveSupabaseRuntimeConfig(undefined, undefined)).toEqual({
      url: 'http://127.0.0.1:54321',
      publishableKey: 'demo-placeholder-key',
      configured: false,
    });
  });

  it('fails closed when either value is missing or the URL is invalid', () => {
    expect(resolveSupabaseRuntimeConfig('https://project.supabase.co', undefined).configured).toBe(false);
    expect(resolveSupabaseRuntimeConfig(undefined, 'publishable-key').configured).toBe(false);
    expect(resolveSupabaseRuntimeConfig('javascript:alert(1)', 'publishable-key').configured).toBe(false);
  });

  it('accepts a valid HTTPS project URL and non-empty publishable key', () => {
    expect(resolveSupabaseRuntimeConfig('https://project.supabase.co', 'publishable-key')).toEqual({
      url: 'https://project.supabase.co',
      publishableKey: 'publishable-key',
      configured: true,
    });
  });

  it('allows local HTTP URLs for local Supabase development', () => {
    expect(resolveSupabaseRuntimeConfig('http://127.0.0.1:54321', 'local-key').configured).toBe(true);
  });
});
