import { describe, expect, it } from 'vitest';
import { resolveSupabaseRuntimeConfig } from '../integrations/supabase/config';

const projectRef = 'mfjletoyhxipmqltzpwx';
const projectUrl = `https://${projectRef}.supabase.co`;

describe('resolveSupabaseRuntimeConfig', () => {
  it('uses a loopback-only placeholder when configuration is absent', () => {
    expect(resolveSupabaseRuntimeConfig(undefined, undefined)).toEqual({
      url: 'http://127.0.0.1:54321',
      publishableKey: 'demo-placeholder-key',
      configured: false,
    });
  });

  it('fails closed when either value is missing or the URL is invalid', () => {
    expect(resolveSupabaseRuntimeConfig(projectUrl, undefined, true, projectRef).configured).toBe(false);
    expect(resolveSupabaseRuntimeConfig(undefined, 'publishable-key', true, projectRef).configured).toBe(false);
    expect(resolveSupabaseRuntimeConfig('javascript:alert(1)', 'publishable-key', true, projectRef).configured).toBe(false);
  });

  it('requires explicit staging opt-in even when valid credentials and project reference are present', () => {
    expect(resolveSupabaseRuntimeConfig(projectUrl, 'publishable-key', false, projectRef).configured).toBe(false);
  });

  it('requires an explicit project reference for hosted Supabase configuration', () => {
    expect(resolveSupabaseRuntimeConfig(projectUrl, 'publishable-key', true).configured).toBe(false);
  });

  it('rejects a project reference that does not match the URL host', () => {
    expect(resolveSupabaseRuntimeConfig(projectUrl, 'publishable-key', true, 'kamqkdgstmftravigdhn').configured).toBe(false);
  });

  it('accepts the URL only when its project host matches the explicit reference', () => {
    expect(resolveSupabaseRuntimeConfig(projectUrl, 'publishable-key', true, projectRef)).toEqual({
      url: projectUrl,
      publishableKey: 'publishable-key',
      configured: true,
    });
  });

  it('allows loopback Supabase development without a hosted project reference', () => {
    expect(resolveSupabaseRuntimeConfig('http://127.0.0.1:54321', 'local-key', true).configured).toBe(true);
  });

  it('rejects non-loopback HTTP URLs', () => {
    expect(resolveSupabaseRuntimeConfig('http://project.supabase.co', 'publishable-key', true, projectRef).configured).toBe(false);
  });
});
