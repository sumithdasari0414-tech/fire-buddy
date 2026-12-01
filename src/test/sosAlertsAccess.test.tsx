import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const channel = { on: () => channel, subscribe: () => channel };
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ order: () => ({ limit: async () => ({ data: null, error: { code: "42501", message: "permission denied for table sos_alerts" } }) }) }) }),
    channel: () => channel,
    removeChannel: () => {},
  },
}));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ t: (k: string) => k }) }));

import { SosAlertsPanel } from "@/components/dashboard/SosAlertsPanel";

describe("SOS alerts panel when the backend denies access", () => {
  it("shows an unavailable state and no SOS records", async () => {
    render(<SosAlertsPanel />);
    expect(await screen.findByText(/SOS feed unavailable/)).toBeTruthy();
    expect(screen.queryByText(/active/)).toBeNull();
  });
});
