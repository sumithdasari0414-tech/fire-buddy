import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mocks.from },
}));
vi.mock('@/i18n/I18nProvider', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

import { SosAlertsPanel } from '@/components/dashboard/SosAlertsPanel';

describe('SOS alerts panel before trusted staff identity is available', () => {
  it('shows an explicit unavailable state without exposing records', () => {
    render(<SosAlertsPanel />);

    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('SOS feed unavailable')).toBeTruthy();
    expect(screen.getByText(/Trusted staff access has not been configured and verified/)).toBeTruthy();
    expect(screen.queryByText(/LIVE/)).toBeNull();
    expect(screen.queryByText(/active/)).toBeNull();
  });

  it('does not query the SOS table from the client', () => {
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
