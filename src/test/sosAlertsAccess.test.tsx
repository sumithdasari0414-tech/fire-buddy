import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const invokeFirebaseFunction = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/firebase/edgeFunctions", () => ({
  invokeFirebaseFunction,
}));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ t: (k: string) => k }) }));

import { SosAlertsPanel } from "@/components/dashboard/SosAlertsPanel";

describe("SOS alerts panel when the backend denies access", () => {
  it("shows an unavailable state and no SOS records", async () => {
    invokeFirebaseFunction.mockResolvedValue({ data: null, error: new Error("staff role required") });
    render(<SosAlertsPanel />);
    expect(await screen.findByText(/SOS feed unavailable/)).toBeTruthy();
    expect(screen.queryByText(/active/)).toBeNull();
  });

  it("loads an authorized alert and asks the backend to acknowledge it", async () => {
    invokeFirebaseFunction.mockResolvedValue({
      data: { alerts: [{
        id: "a6ba8e4d-60f7-4f1c-b795-953e077f921d", caller_name: "Caller", caller_phone: null,
        latitude: 12, longitude: 77, accuracy: 20, address: null, city: null,
        emergency_type: "fire", status: "active", language: "en", notes: null,
        created_at: "2026-12-28T12:00:00.000Z",
      }] },
      error: null,
    });
    render(<SosAlertsPanel />);
    expect(await screen.findByText("fire emergency")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "responder.acknowledge" }));
    await waitFor(() => expect(invokeFirebaseFunction.mock.calls.some((call) => call[1]?.body?.action === "update")).toBe(true));
    const updateCall = invokeFirebaseFunction.mock.calls.find((call) => call[1]?.body?.action === "update");
    expect(updateCall?.[1].body).toEqual({
      action: "update", id: "a6ba8e4d-60f7-4f1c-b795-953e077f921d", from: "active", status: "acknowledged",
    });
  });
});

