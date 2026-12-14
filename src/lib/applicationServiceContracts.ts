/**
 * Typed application-service ports. Implementations belong in trusted backend
 * functions; presentation components must not write protected records directly.
 */
export interface RequestMetadata {
  readonly requestId: string;
  readonly idempotencyKey?: string;
}

export type ServiceFailureCode =
  | "unauthenticated"
  | "permission-denied"
  | "validation-failed"
  | "conflict"
  | "not-found"
  | "unavailable"
  | "timeout"
  | "internal";

export type ServiceResult<T> =
  | { readonly ok: true; readonly value: T; readonly provenance: "verified-backend" }
  | { readonly ok: false; readonly code: ServiceFailureCode; readonly retryable: boolean; readonly requestId: string };

export interface IncidentCommand {
  readonly incidentId: string;
  readonly expectedVersion: number;
  readonly action: "acknowledge" | "classify" | "assign" | "close" | "reopen";
  readonly reason: string;
  readonly stationId: string;
}

export interface DispatchCommand {
  readonly dispatchId: string;
  readonly incidentId: string;
  readonly expectedIncidentVersion: number;
  readonly expectedDispatchVersion: number;
  readonly action: "approve" | "cancel" | "reconcile";
  readonly stationId: string;
}

export interface IncidentApplicationService {
  getIncident(id: string, metadata: RequestMetadata): Promise<ServiceResult<unknown>>;
  execute(command: IncidentCommand, metadata: RequestMetadata): Promise<ServiceResult<unknown>>;
}

export interface DispatchApplicationService {
  getDispatch(id: string, metadata: RequestMetadata): Promise<ServiceResult<unknown>>;
  execute(command: DispatchCommand, metadata: RequestMetadata): Promise<ServiceResult<unknown>>;
}

export interface MembershipApplicationService {
  getCurrentMembership(metadata: RequestMetadata): Promise<ServiceResult<unknown>>;
}

export interface AuditApplicationService {
  recordSecurityEvent(event: {
    readonly action: string;
    readonly resourceType: string;
    readonly resourceId: string;
    readonly outcome: "allowed" | "denied" | "failed";
    readonly requestId: string;
  }): Promise<void>;
}

/** No browser implementation or operational provider is registered by this contract. */
export const APPLICATION_SERVICE_BOUNDARY = Object.freeze({
  implementationsRegistered: false,
  protectedWritesMustBeServerSide: true,
  frontendRoleClaimsAreAuthoritative: false,
});
