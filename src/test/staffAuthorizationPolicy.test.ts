import { describe, expect, it } from 'vitest';
import {
  evaluateStaffClaims,
  STAFF_ROLES,
  type StaffRole,
} from '../../supabase/functions/_shared/staffAuthorizationPolicy';

const verifiedClaims = (role: StaffRole) => ({
  role,
  email_verified: true,
  firebase: { sign_in_provider: 'password' },
});

describe('evaluateStaffClaims', () => {
  it.each(STAFF_ROLES)('accepts a verified %s claim when all staff roles are allowed', (role) => {
    expect(evaluateStaffClaims(verifiedClaims(role))).toBeNull();
  });

  it('rejects anonymous accounts even when a role claim is present', () => {
    expect(evaluateStaffClaims({
      ...verifiedClaims('admin'),
      firebase: { sign_in_provider: 'anonymous' },
    })).toBe('anonymous_account');
  });

  it('rejects missing and unverified email claims', () => {
    expect(evaluateStaffClaims({ role: 'viewer' })).toBe('unverified_email');
    expect(evaluateStaffClaims({ ...verifiedClaims('viewer'), email_verified: false }))
      .toBe('unverified_email');
  });

  it('rejects missing, unknown and malformed role claims', () => {
    expect(evaluateStaffClaims({ email_verified: true })).toBe('role_not_permitted');
    expect(evaluateStaffClaims({ ...verifiedClaims('viewer'), role: 'superuser' }))
      .toBe('role_not_permitted');
    expect(evaluateStaffClaims({ ...verifiedClaims('viewer'), role: 42 }))
      .toBe('role_not_permitted');
  });

  it('enforces endpoint-specific role allowlists', () => {
    expect(evaluateStaffClaims(verifiedClaims('viewer'), ['dispatcher', 'admin']))
      .toBe('role_not_permitted');
    expect(evaluateStaffClaims(verifiedClaims('dispatcher'), ['dispatcher', 'admin']))
      .toBeNull();
  });
});
