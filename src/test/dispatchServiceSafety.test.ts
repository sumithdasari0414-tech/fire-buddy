import { describe, expect, it } from "vitest";
import {
  DispatchIntegrationUnavailableError,
  getDispatchServiceProvider,
  isDispatchServiceConnected,
  submitApprovedDispatch,
} from "@/services/dispatchService";
import type { DispatchRecord } from "@/integrations/firebase/dispatches";

const dispatch = (status: DispatchRecord["status"]) => ({
  id: "dispatch-test",
  incidentId: "incident-test",
  stationId: "station-test",
  vehicleId: null,
  incidentLocation: null,
  status,
  statusVerified: true,
  referencesVerified: true,
} as DispatchRecord);

describe("dispatch integration safety boundary", () => {
  it("starts with no external provider configured", () => {
    expect(getDispatchServiceProvider().isConfigured()).toBe(false);
    expect(isDispatchServiceConnected()).toBe(false);
  });

  it("never submits a dispatch that has not been approved", async () => {
    await expect(submitApprovedDispatch(dispatch("pending_approval"), "dispatcher-test"))
      .rejects.toThrow("Only a dispatcher-approved dispatch may be submitted.");
  });

  it("fails closed for an approved dispatch when no authorized provider is connected", async () => {
    await expect(submitApprovedDispatch(dispatch("approved"), "dispatcher-test"))
      .rejects.toBeInstanceOf(DispatchIntegrationUnavailableError);
  });

  it("rejects an apparently approved dispatch when source status or ownership references are unverified", async () => {
    const unverified = {
      ...dispatch("approved"),
      statusVerified: false,
      referencesVerified: false,
    };
    await expect(submitApprovedDispatch(unverified, "dispatcher-test"))
      .rejects.toThrow("status and ownership references must be verified");
  });
});
