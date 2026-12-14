import { describe, expect, it } from 'vitest';
import { shouldEnforceAppCheck } from '../../functions/src/appCheckPolicy';

describe('callable App Check enforcement policy', () => {
  it('enforces App Check by default when environment is absent', () => {
    expect(shouldEnforceAppCheck({})).toBe(true);
  });

  it('disables enforcement only for the explicit Firebase Emulator marker', () => {
    expect(shouldEnforceAppCheck({ FUNCTIONS_EMULATOR: 'true' })).toBe(false);
  });

  it('fails closed for all other marker values', () => {
    for (const value of ['false', '1', 'TRUE', '', 'yes']) {
      expect(shouldEnforceAppCheck({ FUNCTIONS_EMULATOR: value })).toBe(true);
    }
  });
});
