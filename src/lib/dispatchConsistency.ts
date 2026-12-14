/**
 * Dispatch transaction policy contract. This module does not write Firestore
 * or contact external dispatch providers.
 */
export type DispatchState = "draft" | "pending-approval" | "approved" | "submitted" | "cancelled" | "failed";
export interface DispatchSnapshot {
  readonly id: string;
  readonly incidentId: string;
  readonly incidentVersion: number;
  readonly dispatchVersion: number;
  readonly state: DispatchState;
}
export interface DispatchMutation {
  readonly action: "approve" | "submit" | "cancel" | "reconcile";
  readonly expectedIncidentVersion: number;
  readonly expectedDispatchVersion: number;
  readonly idempotencyKey: string;
}
export type DispatchConsistencyResult =
  | { readonly ok: true; readonly nextState: DispatchState; readonly idempotencyKey: string }
  | { readonly ok: false; readonly reason: "stale-incident-version" | "stale-dispatch-version" | "invalid-transition" | "invalid-idempotency-key" | "incident-not-eligible" };

const ALLOWED: Readonly<Record<DispatchState, readonly DispatchState[]>> = {
  draft: ["pending-approval", "cancelled"],
  "pending-approval": ["approved", "cancelled"],
  approved: ["submitted", "cancelled", "failed"],
  submitted: [],
  cancelled: [],
  failed: ["approved", "cancelled"],
};

export function validateDispatchMutation(
  dispatch: DispatchSnapshot,
  mutation: DispatchMutation,
  incident: { readonly version: number; readonly status: "reported" | "verified" | "assigned" | "contained" | "closed" },
): DispatchConsistencyResult {
  if (!/^[A-Za-z0-9._:-]{16,128}$/.test(mutation.idempotencyKey)) {
    return { ok: false, reason: "invalid-idempotency-key" };
  }
  if (dispatch.incidentVersion !== mutation.expectedIncidentVersion ||
      incident.version !== mutation.expectedIncidentVersion) {
    return { ok: false, reason: "stale-incident-version" };
  }
  if (dispatch.dispatchVersion !== mutation.expectedDispatchVersion) {
    return { ok: false, reason: "stale-dispatch-version" };
  }
  if (incident.status === "closed") return { ok: false, reason: "incident-not-eligible" };

  const target: Record<DispatchMutation["action"], DispatchState> = {
    approve: "approved",
    submit: "submitted",
    cancel: "cancelled",
    reconcile: dispatch.state,
  };
  const nextState = target[mutation.action];
  if (nextState !== dispatch.state && !ALLOWED[dispatch.state].includes(nextState)) {
    return { ok: false, reason: "invalid-transition" };
  }
  if (mutation.action === "submit" && dispatch.state !== "approved") {
    return { ok: false, reason: "invalid-transition" };
  }
  return { ok: true, nextState, idempotencyKey: mutation.idempotencyKey };
}

export const DISPATCH_CONSISTENCY_CAPABILITIES = Object.freeze({
  databaseTransactionImplemented: false,
  durableIdempotencyStoreImplemented: false,
  retryQueueImplemented: false,
  reconciliationWorkerImplemented: false,
  externalSubmissionEnabled: false,
});
