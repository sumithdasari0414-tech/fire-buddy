import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { FirebaseAdminStaffAuthAdapter } from './firebaseAdminAuthAdapter';
import { FirebaseAdminStaffMembershipRepository } from './firebaseAdminMembershipRepository';
import { FirebaseAdminOperationalResourceRepository } from './firebaseAdminOperationalResourceRepository';
import {
  CallableAuthorizationError,
  requireAuthorizedOperationalResource,
} from './callableAuthorization';
import { StaffAuthenticationError } from './authentication';
import { toPublicIncidentSummary } from './incidentSummary';
import { toPublicStationSummary } from './stationSummary';
import { toPublicVehicleSummary } from './vehicleSummary';
import { toPublicAlertSummary } from './alertSummary';
import { toPublicDispatchSummary } from './dispatchSummary';
import { toPublicIncidentSources } from './incidentSources';
import { FirebaseAdminIncidentSourceRepository } from './firebaseAdminIncidentSourceRepository';
import { FirebaseAdminIncidentFeedRepository } from './firebaseAdminIncidentFeedRepository';
import { FirebaseAdminDirectoryRepository } from './firebaseAdminDirectoryRepository';
import { areDirectoryFeedsEnabled } from './directoryFeedFeatureFlag';
import { resolveAuthenticatedStaffContext } from './staffContext';
import { toPublicActiveStaffContext } from './staffContextResponse';
import { parseCallableResourceId } from './callableInput';
import { shouldEnforceAppCheck } from './appCheckPolicy';
import { randomUUID } from 'node:crypto';
import { FirebaseAdminCommandTransactionRunner } from './firebaseAdminCommandTransactionRunner';
import { TransactionalOperationalCommands, type VerifiedCommandActor } from './transactionalOperationalCommands';
import { FirebaseAdminDuplicateCandidateQueue } from './duplicateCandidateQueue';
import { toDuplicateReviewActor } from './duplicateReviewAuthorization';
import { writeOperationalLog } from './structuredOperationalLogger';
import { FirebaseFunctionsStructuredLogSink } from './firebaseFunctionsLogSink';
import { IncidentIntakeService } from './incidentIntake';
import { canReadCitizenIncidentStatus } from './citizenIncidentStatus';
import { isCitizenSosIntakeEnabled, isOperationalCommandsEnabled } from './citizenSosFeatureFlag';
import { authenticateFirebaseCitizenRequest, CitizenAuthenticationError } from './citizenAuthentication';
import { isBoundedCallablePayload } from './callablePayload';




function requireBoundedCallablePayload(data: unknown): void {
  if (!isBoundedCallablePayload(data)) {
    throw new HttpsError('invalid-argument', 'Request payload exceeds the accepted limits.');
  }
}

const app = getApps()[0] ?? initializeApp();
const auth = new FirebaseAdminStaffAuthAdapter(getAuth(app));
const memberships = new FirebaseAdminStaffMembershipRepository(getFirestore(app));

/**
 * Returns only the caller's canonical, active staff membership.
 *
 * This endpoint is read-only. It does not expose incident records, contacts,
 * dispatches, vehicles, stations or any operational mutation capability.
 * The caller cannot select a UID, organization, role or station scope.
 */
export const getMyStaffContext = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    // Emulator integration runs without App Check; deployed endpoints require it.
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const authorizationHeader = request.rawRequest.headers.authorization;
    try {
      // Authenticate before performing any membership lookup. The helper
      // verifies token revocation and re-reads the Auth user disabled state.
      const context = await resolveAuthenticatedStaffContext(
        authorizationHeader,
        auth,
        memberships,
      );

      const publicContext = toPublicActiveStaffContext(context);
      if (!publicContext) {
        throw new HttpsError('permission-denied', 'An active staff membership is required.');
      }
      return publicContext;
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error instanceof StaffAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A valid verified staff sign-in is required.');
      }
      // Do not expose Firestore paths, membership data or provider errors.
      throw new HttpsError('permission-denied', 'Staff membership could not be verified.');
    }
  },
);


const operationalResources = new FirebaseAdminOperationalResourceRepository(getFirestore(app));
const incidentSources = new FirebaseAdminIncidentSourceRepository(getFirestore(app));

async function requireCallableResource(
  input: Parameters<typeof requireAuthorizedOperationalResource>[0],
) {
  try {
    return await requireAuthorizedOperationalResource(input);
  } catch (error) {
    if (error instanceof CallableAuthorizationError) {
      throw new HttpsError(error.code, error.message);
    }
    throw new HttpsError('permission-denied', 'Resource access could not be verified.');
  }
}


/**
 * Returns a minimal incident summary only after server-side identity,
 * canonical membership, organization and station authorization.
 * Exact location, caller/contact data, descriptions and impact details are
 * intentionally excluded. No write or dispatch capability is provided.
 */
export const getAuthorizedIncidentSummary = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const incidentId = parseCallableResourceId(request.data, 'incidentId');
    if (!incidentId) {
      throw new HttpsError('invalid-argument', 'A valid incident ID is required.');
    }

    const resource = await requireCallableResource({
      authorizationHeader: request.rawRequest.headers.authorization,
      collection: 'incidents',
      resourceId: incidentId,
      allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
      auth,
      membershipRepository: memberships,
      resourceRepository: operationalResources,
      deniedMessage: 'Incident access is not permitted.',
    });
    return toPublicIncidentSummary(resource.resourceId, resource.data);
  },
);


/**
 * Returns a minimal station directory entry only after server-side identity,
 * canonical membership, organization and station-scope authorization.
 * Coordinates, addresses, contacts, staffing and raw document fields are excluded.
 */
export const getAuthorizedStationSummary = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const stationId = parseCallableResourceId(request.data, 'stationId');
    if (!stationId) {
      throw new HttpsError('invalid-argument', 'A valid station ID is required.');
    }

    const resource = await requireCallableResource({
      authorizationHeader: request.rawRequest.headers.authorization,
      collection: 'stations',
      resourceId: stationId,
      allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
      auth,
      membershipRepository: memberships,
      resourceRepository: operationalResources,
      deniedMessage: 'Station access is not permitted.',
    });
    return toPublicStationSummary(resource.resourceId, resource.data);
  },
);


/**
 * Returns a minimal vehicle directory entry after server-side staff and
 * resource-scope authorization. Live coordinates, crew, route, assignment,
 * contact and raw operational fields are never returned.
 */
export const getAuthorizedVehicleSummary = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const vehicleId = parseCallableResourceId(request.data, 'vehicleId');
    if (!vehicleId) {
      throw new HttpsError('invalid-argument', 'A valid vehicle ID is required.');
    }

    const resource = await requireCallableResource({
      authorizationHeader: request.rawRequest.headers.authorization,
      collection: 'vehicles',
      resourceId: vehicleId,
      allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
      auth,
      membershipRepository: memberships,
      resourceRepository: operationalResources,
      deniedMessage: 'Vehicle access is not permitted.',
    });
    return toPublicVehicleSummary(resource.resourceId, resource.data);
  },
);


/**
 * Returns a minimal alert summary after verified staff and server-derived
 * organization/station authorization. Reporter, contact, location, narrative
 * and response details are excluded. This endpoint is read-only.
 */
export const getAuthorizedAlertSummary = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const alertId = parseCallableResourceId(request.data, 'alertId');
    if (!alertId) {
      throw new HttpsError('invalid-argument', 'A valid alert ID is required.');
    }

    const resource = await requireCallableResource({
      authorizationHeader: request.rawRequest.headers.authorization,
      collection: 'alerts',
      resourceId: alertId,
      allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
      auth,
      membershipRepository: memberships,
      resourceRepository: operationalResources,
      deniedMessage: 'Alert access is not permitted.',
    });
    return toPublicAlertSummary(resource.resourceId, resource.data);
  },
);

/**
 * Returns a minimal dispatch lifecycle summary after verified staff and
 * server-derived organization/station authorization. Responder identity,
 * vehicle, route, location, contact and incident narrative are excluded.
 * This callable is read-only and does not create or modify dispatches.
 */
export const getAuthorizedDispatchSummary = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const dispatchId = parseCallableResourceId(request.data, 'dispatchId');
    if (!dispatchId) {
      throw new HttpsError('invalid-argument', 'A valid dispatch ID is required.');
    }

    const resource = await requireCallableResource({
      authorizationHeader: request.rawRequest.headers.authorization,
      collection: 'dispatches',
      resourceId: dispatchId,
      allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
      auth,
      membershipRepository: memberships,
      resourceRepository: operationalResources,
      deniedMessage: 'Dispatch access is not permitted.',
    });
    return toPublicDispatchSummary(resource.resourceId, resource.data);
  },
);

/**
 * Returns a bounded, privacy-minimized source list only after the parent
 * incident has passed the same server-side staff and resource authorization.
 * Source notes, reporter/contact data and raw source documents are excluded.
 */
export const getAuthorizedIncidentSources = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const incidentId = parseCallableResourceId(request.data, 'incidentId');
    if (!incidentId) {
      throw new HttpsError('invalid-argument', 'A valid incident ID is required.');
    }

    await requireCallableResource({
      authorizationHeader: request.rawRequest.headers.authorization,
      collection: 'incidents',
      resourceId: incidentId,
      allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
      auth,
      membershipRepository: memberships,
      resourceRepository: operationalResources,
      deniedMessage: 'Incident source access is not permitted.',
    });
    const sourceDocuments = await incidentSources.findByIncidentId(incidentId);
    return {
      incidentId: incidentId,
      sources: toPublicIncidentSources(sourceDocuments),
    };
  },
);



// Duplicate review is deliberately disabled by default. It can only be enabled
// after explicit deployment configuration and a security/operational review.
// These endpoints do not merge incidents or contact any emergency provider.
const duplicateReviewEnabled = process.env.FIREBUDDY_DUPLICATE_REVIEW_ENABLED === 'true';
const commandService = new TransactionalOperationalCommands(
  new FirebaseAdminCommandTransactionRunner(getFirestore(app)),
  () => randomUUID(),
);
const duplicateQueue = new FirebaseAdminDuplicateCandidateQueue(getFirestore(app));
const operationalLogSink = new FirebaseFunctionsStructuredLogSink();

function logDuplicateReview(
  action: string,
  outcome: 'success' | 'denied' | 'failure',
  startedAt: number,
  errorCode?: string,
) {
  try {
    writeOperationalLog(
      operationalLogSink,
      outcome === 'failure' ? 'error' : outcome === 'denied' ? 'warn' : 'info',
      {
        eventName: 'duplicate-review',
        requestId: randomUUID(),
        action,
        resourceType: 'incident',
        outcome,
        durationMs: Math.max(0, Date.now() - startedAt),
        dependency: 'firestore',
        ...(errorCode ? { errorCode } : {}),
      },
    );
  } catch {
    // Observability must never change an authorization or domain decision.
  }
}

async function requireDuplicateReviewActor(authorizationHeader: string | undefined) {
  let context;
  try {
    context = await resolveAuthenticatedStaffContext(authorizationHeader, auth, memberships);
  } catch (error) {
    if (error instanceof StaffAuthenticationError) {
      throw new HttpsError('unauthenticated', 'A verified staff sign-in is required.');
    }
    throw new HttpsError('permission-denied', 'Canonical staff membership could not be verified.');
  }
  const actor = toDuplicateReviewActor(context);
  if (!actor) throw new HttpsError('permission-denied', 'Active dispatcher or administrator membership is required.');
  return actor;
}

function requireDuplicateReviewEnabled(action: string) {
  if (!duplicateReviewEnabled) {
    logDuplicateReview(action, 'denied', Date.now(), 'FEATURE_DISABLED');
    throw new HttpsError('failed-precondition', 'Duplicate review is disabled in this environment.');
  }
}

function parseDuplicateReviewLimit(data: unknown): number {
  if (data === undefined || data === null) return 25;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpsError('invalid-argument', 'Invalid queue request.');
  }
  const keys = Object.keys(data as Record<string, unknown>);
  if (keys.some((key) => key !== 'limit') || keys.length > 1) {
    throw new HttpsError('invalid-argument', 'Invalid queue request.');
  }
  const value = (data as Record<string, unknown>).limit;
  if (value === undefined) return 25;
  if (!Number.isSafeInteger(value) || Number(value) < 1 || Number(value) > 50) {
    throw new HttpsError('invalid-argument', 'Queue limit must be between 1 and 50.');
  }
  return Number(value);
}

/** Lists pending duplicate candidates within canonical organization/station scope. */
export const listPendingDuplicateCandidates = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const startedAt = Date.now();
    requireDuplicateReviewEnabled('queue.list');
    const actor = await requireDuplicateReviewActor(request.rawRequest.headers.authorization);
    const limit = parseDuplicateReviewLimit(request.data);
    try {
      const candidates = await duplicateQueue.listPending({
        organizationId: actor.organizationId,
        role: actor.role,
        stationIds: actor.stationIds,
      }, limit);
      logDuplicateReview('queue.list', 'success', startedAt);
      return { candidates };
    } catch {
      logDuplicateReview('queue.list', 'failure', startedAt, 'QUEUE_UNAVAILABLE');
      throw new HttpsError('permission-denied', 'Duplicate review queue could not be loaded.');
    }
  },
);

/** Creates an advisory candidate only; the two incident records remain unchanged. */
export const createDuplicateCandidate = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const startedAt = Date.now();
    requireDuplicateReviewEnabled('candidate.create');
    const data = request.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        Object.keys(data).sort().join(',') !== 'firstIncidentId,secondIncidentId') {
      throw new HttpsError('invalid-argument', 'Two incident IDs are required.');
    }
    const firstIncidentId = parseCallableResourceId({ firstIncidentId: data.firstIncidentId }, 'firstIncidentId');
    const secondIncidentId = parseCallableResourceId({ secondIncidentId: data.secondIncidentId }, 'secondIncidentId');
    if (!firstIncidentId || !secondIncidentId) {
      throw new HttpsError('invalid-argument', 'Valid incident IDs are required.');
    }
    const actor = await requireDuplicateReviewActor(request.rawRequest.headers.authorization);
    const result = await commandService.createDuplicateCandidate({ actor, firstIncidentId, secondIncidentId });
    if (!result.ok) {
      logDuplicateReview('candidate.create', 'denied', startedAt, 'COMMAND_REJECTED');
      const code = result.code === 'not-found' ? 'not-found'
        : result.code === 'permission-denied' ? 'permission-denied'
        : result.code === 'conflict' ? 'already-exists'
        : 'invalid-argument';
      throw new HttpsError(code, 'Duplicate candidate could not be created.');
    }
    logDuplicateReview('candidate.create', 'success', startedAt);
    return { candidateId: result.id, status: 'pending-review' };
  },
);

/** Records a reasoned human review decision; no incident state is modified. */
export const reviewDuplicateCandidate = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const startedAt = Date.now();
    requireDuplicateReviewEnabled('candidate.review');
    const data = request.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        Object.keys(data).sort().join(',') !== 'candidateId,decision,reason' ||
        !['confirmed-duplicate', 'distinct-incidents', 'deferred'].includes(String(data.decision)) ||
        typeof data.reason !== 'string' || data.reason.trim().length < 8 || data.reason.length > 500) {
      throw new HttpsError('invalid-argument', 'A candidate, decision and review reason are required.');
    }
    const candidateId = parseCallableResourceId({ candidateId: data.candidateId }, 'candidateId');
    if (!candidateId) throw new HttpsError('invalid-argument', 'A valid candidate ID is required.');
    const actor = await requireDuplicateReviewActor(request.rawRequest.headers.authorization);
    const result = await commandService.reviewDuplicateCandidate({
      actor, candidateId,
      decision: data.decision as 'confirmed-duplicate' | 'distinct-incidents' | 'deferred',
      reason: data.reason,
    });
    if (!result.ok) {
      logDuplicateReview('candidate.review', 'denied', startedAt, 'COMMAND_REJECTED');
      const code = result.code === 'not-found' ? 'not-found'
        : result.code === 'permission-denied' ? 'permission-denied'
        : result.code === 'conflict' ? 'aborted'
        : 'invalid-argument';
      throw new HttpsError(code, 'Duplicate candidate review could not be recorded.');
    }
    logDuplicateReview('candidate.review', 'success', startedAt);
    return { candidateId: result.id, decision: data.decision, status: 'reviewed' };
  },
);


/**
 * Citizen SOS intake requires a non-anonymous Firebase Auth identity.
 * Identity is derived from callable auth context; the source is fixed
 * server-side. Incident, idempotency receipt and audit record are atomic.
 */
const citizenIncidentIntake = new IncidentIntakeService(
  new FirebaseAdminCommandTransactionRunner(getFirestore(app)),
  () => randomUUID(),
);

export const submitCitizenSos = onCall(
  {
    timeoutSeconds: 15,
    maxInstances: 10,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    // Fail closed in every environment unless the owner explicitly enables
    // citizen intake after staging and policy review. This prevents an
    // accidental deployment from accepting live SOS reports by default.
    if (!isCitizenSosIntakeEnabled(process.env)) {
      throw new HttpsError('failed-precondition', 'Citizen SOS intake is disabled in this environment.');
    }
    let citizen;
    try {
      citizen = await authenticateFirebaseCitizenRequest(
        request.rawRequest.headers.authorization,
        auth,
      );
    } catch (error) {
      if (error instanceof CitizenAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A valid, active citizen sign-in is required.');
      }
      throw new HttpsError('unauthenticated', 'A valid, active citizen sign-in is required.');
    }
    const data = request.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        Object.keys(data).sort().join(',') !== 'draft,requestId' ||
        typeof data.requestId !== 'string') {
      throw new HttpsError('invalid-argument', 'Invalid SOS request.');
    }
    const result = await citizenIncidentIntake.submit({
      requestId: data.requestId,
      source: 'citizen_sos',
      actorUid: citizen.uid,
      draft: data.draft,
    });
    if (!result.ok) {
      if (result.code === 'invalid-draft' || result.code === 'invalid-request' ||
          result.code === 'invalid-generated-id') {
        throw new HttpsError('invalid-argument', 'The SOS report is incomplete or invalid.');
      }
      if (result.code === 'idempotency-conflict' ||
          result.code === 'idempotency-record-inconsistent') {
        throw new HttpsError('aborted', 'This SOS request conflicts with an earlier submission.');
      }
      throw new HttpsError('internal', 'SOS intake could not be completed.');
    }
    return {
      incidentId: result.incidentId,
      status: 'persisted',
      replayed: result.replayed,
    };
  },
);


/** Resolve an operational actor exclusively from the verified token and canonical membership. */
async function requireOperationalCommandActor(authorizationHeader: string | undefined): Promise<VerifiedCommandActor> {
  let context;
  try {
    context = await resolveAuthenticatedStaffContext(authorizationHeader, auth, memberships);
  } catch (error) {
    if (error instanceof StaffAuthenticationError) {
      throw new HttpsError('unauthenticated', 'A verified staff sign-in is required.');
    }
    throw new HttpsError('permission-denied', 'Canonical staff membership could not be verified.');
  }
  const membership = context.membership;
  if (!context.identity?.uid || membership.found !== true ||
      membership.membership.status !== 'active' ||
      context.identity.uid !== membership.membership.uid ||
      !['responder', 'dispatcher', 'admin'].includes(membership.membership.role) ||
      !Array.isArray(membership.membership.stationIds) ||
      membership.membership.stationIds.length > 30 ||
      (membership.membership.role !== 'admin' && membership.membership.stationIds.length === 0)) {
    throw new HttpsError('permission-denied', 'Active operational staff membership is required.');
  }
  return Object.freeze({
    uid: membership.membership.uid,
    role: membership.membership.role,
    organizationId: membership.membership.organizationId,
    stationIds: Object.freeze([...membership.membership.stationIds]),
    membershipActive: true,
  });
}

function commandError(result: { ok: false; code: string }): never {
  const code = result.code === 'not-found' ? 'not-found'
    : result.code === 'permission-denied' ? 'permission-denied'
    : result.code === 'conflict' ? 'aborted'
    : result.code === 'invalid-transition' ? 'failed-precondition'
    : 'invalid-argument';
  throw new HttpsError(code, 'The requested operational command was rejected.');
}

/** All incident verification, assignment and lifecycle writes pass this server authorization boundary. */
export const executeAuthorizedIncidentCommand = onCall(
  { timeoutSeconds: 15, maxInstances: 10, enforceAppCheck: shouldEnforceAppCheck(process.env) },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    if (!isOperationalCommandsEnabled(process.env)) {
      throw new HttpsError('failed-precondition', 'Operational commands are disabled in this environment.');
    }
    const data = request.data as Record<string, unknown> | null;
    const allowed = ['action', 'assigneeUid', 'evidenceReference', 'expectedVersion', 'idempotencyKey', 'incidentId', 'reason', 'severity', 'severityProvenance', 'targetStationId'];
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        Object.keys(data).some((key) => !allowed.includes(key)) ||
        typeof data.idempotencyKey !== 'string' ||
        !['verify', 'assign', 'contain', 'close', 'reopen', 'classify'].includes(String(data.action))) {
      throw new HttpsError('invalid-argument', 'Invalid incident command.');
    }
    const actor = await requireOperationalCommandActor(request.rawRequest.headers.authorization);
    const result = await commandService.executeIncidentCommand({
      actor,
      incidentId: String(data.incidentId ?? ''),
      expectedVersion: Number(data.expectedVersion),
      idempotencyKey: data.idempotencyKey,
      action: data.action as 'verify' | 'assign' | 'contain' | 'close' | 'reopen' | 'classify',
      reason: String(data.reason ?? ''),
      ...(typeof data.targetStationId === 'string' ? { targetStationId: data.targetStationId } : {}),
      ...(typeof data.assigneeUid === 'string' ? { assigneeUid: data.assigneeUid } : {}),
      ...(typeof data.severity === 'string' ? { severity: data.severity as 'low' | 'medium' | 'high' | 'critical' } : {}),
      ...(typeof data.severityProvenance === 'string' ? { severityProvenance: data.severityProvenance as 'qualified-review' | 'external-provider' | 'unverified-report' } : {}),
      ...(typeof data.evidenceReference === 'string' ? { evidenceReference: data.evidenceReference } : {}),
    });
    if (!result.ok) commandError(result);
    return {
      incidentId: result.id,
      version: result.version,
      status: 'committed',
      replayed: result.idempotentReplay === true,
    };
  },
);

/** Dispatch state changes require verified dispatcher/admin membership and remain provider-side-effect free. */
export const executeAuthorizedDispatchCommand = onCall(
  { timeoutSeconds: 15, maxInstances: 10, enforceAppCheck: shouldEnforceAppCheck(process.env) },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    if (!isOperationalCommandsEnabled(process.env)) {
      throw new HttpsError('failed-precondition', 'Operational commands are disabled in this environment.');
    }
    const data = request.data as Record<string, unknown> | null;
    const allowed = ['action', 'dispatchId', 'expectedDispatchVersion', 'expectedIncidentVersion', 'idempotencyKey', 'reason'];
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        Object.keys(data).some((key) => !allowed.includes(key)) ||
        !['request-approval', 'approve', 'cancel'].includes(String(data.action))) {
      throw new HttpsError('invalid-argument', 'Invalid dispatch command.');
    }
    const actor = await requireOperationalCommandActor(request.rawRequest.headers.authorization);
    const result = await commandService.executeDispatchCommand({
      actor,
      dispatchId: String(data.dispatchId ?? ''),
      expectedDispatchVersion: Number(data.expectedDispatchVersion),
      expectedIncidentVersion: Number(data.expectedIncidentVersion),
      action: data.action as 'request-approval' | 'approve' | 'cancel',
      reason: String(data.reason ?? ''),
      idempotencyKey: String(data.idempotencyKey ?? ''),
    });
    if (!result.ok) commandError(result);
    return { dispatchId: result.id, version: result.version, status: 'committed' };
  },
);


const incidentFeed = new FirebaseAdminIncidentFeedRepository(getFirestore(app));
const directoryRepository = new FirebaseAdminDirectoryRepository(getFirestore(app));
const directoryFeedsEnabled = areDirectoryFeedsEnabled(process.env);

/**
 * Bounded, read-only incident feed. Scope comes only from the verified token
 * and canonical Firestore membership. Null-organization intake records are
 * excluded by the repository query and cannot appear in station queues.
 */
export const listAuthorizedIncidents = onCall(
  {
    timeoutSeconds: 15,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const data = request.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object' || Array.isArray(data)
      || Object.keys(data).some((key) => !['limit', 'cursor'].includes(key))
      || (data.limit !== undefined && (!Number.isSafeInteger(data.limit)
        || Number(data.limit) < 1 || Number(data.limit) > 50))
      || (data.cursor !== undefined && data.cursor !== null
        && (typeof data.cursor !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(data.cursor)))) {
      throw new HttpsError('invalid-argument', 'Invalid incident feed request.');
    }

    let context;
    try {
      context = await resolveAuthenticatedStaffContext(
        request.rawRequest.headers.authorization,
        auth,
        memberships,
      );
    } catch (error) {
      if (error instanceof StaffAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A verified staff sign-in is required.');
      }
      throw new HttpsError('permission-denied', 'Canonical staff membership could not be verified.');
    }

    const membership = context.membership;
    if (!context.identity?.uid || membership.found !== true
      || membership.membership.status !== 'active'
      || membership.membership.uid !== context.identity.uid
      || !['viewer', 'responder', 'dispatcher', 'admin'].includes(membership.membership.role)
      || !Array.isArray(membership.membership.stationIds)
      || membership.membership.stationIds.length > 30
      || (membership.membership.role !== 'admin' && membership.membership.stationIds.length === 0)) {
      throw new HttpsError('permission-denied', 'Active staff membership is required.');
    }

    try {
      return await incidentFeed.list({
        scope: {
          organizationId: membership.membership.organizationId,
          role: membership.membership.role,
          stationIds: membership.membership.stationIds,
        },
        limit: data.limit === undefined ? 25 : Number(data.limit),
        ...(typeof data.cursor === 'string' ? { cursor: data.cursor } : {}),
      });
    } catch {
      throw new HttpsError('permission-denied', 'Incident feed could not be loaded.');
    }
  },
);


/**
 * Paginated station directory. Reads the proposed organization-scoped station
 * subcollection and derives all scope from canonical staff membership.
 * Disabled unless explicitly enabled in an approved staging environment.
 */
export const listAuthorizedStations = onCall(
  {
    timeoutSeconds: 15,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    if (!directoryFeedsEnabled) {
      throw new HttpsError('failed-precondition', 'Station directory is disabled in this environment.');
    }
    const data = request.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object' || Array.isArray(data)
      || Object.keys(data).some((key) => !['limit', 'cursor'].includes(key))
      || (data.limit !== undefined && (!Number.isSafeInteger(data.limit)
        || Number(data.limit) < 1 || Number(data.limit) > 50))
      || (data.cursor !== undefined && data.cursor !== null
        && (typeof data.cursor !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(data.cursor)))) {
      throw new HttpsError('invalid-argument', 'Invalid station directory request.');
    }
    let context;
    try {
      context = await resolveAuthenticatedStaffContext(request.rawRequest.headers.authorization, auth, memberships);
    } catch (error) {
      if (error instanceof StaffAuthenticationError) throw new HttpsError('unauthenticated', 'A verified staff sign-in is required.');
      throw new HttpsError('permission-denied', 'Canonical staff membership could not be verified.');
    }
    const membership = context.membership;
    if (!context.identity?.uid || !membership.found || membership.membership.status !== 'active'
      || membership.membership.uid !== context.identity.uid
      || !['viewer', 'responder', 'dispatcher', 'admin'].includes(membership.membership.role)
      || !Array.isArray(membership.membership.stationIds) || membership.membership.stationIds.length > 30
      || (membership.membership.role !== 'admin' && membership.membership.stationIds.length === 0)) {
      throw new HttpsError('permission-denied', 'Active staff membership is required.');
    }
    try {
      return await directoryRepository.listStations({
        scope: {
          organizationId: membership.membership.organizationId,
          role: membership.membership.role,
          stationIds: membership.membership.stationIds,
        },
        limit: data.limit === undefined ? 25 : Number(data.limit),
        ...(typeof data.cursor === 'string' ? { cursor: data.cursor } : {}),
      });
    } catch {
      throw new HttpsError('permission-denied', 'Station directory could not be loaded.');
    }
  },
);

/**
 * Paginated vehicle directory. Only minimal labels/status are returned;
 * coordinates, crew, route and live assignment details remain excluded.
 * Disabled unless explicitly enabled in an approved staging environment.
 */
export const listAuthorizedVehicles = onCall(
  {
    timeoutSeconds: 15,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    if (!directoryFeedsEnabled) {
      throw new HttpsError('failed-precondition', 'Vehicle directory is disabled in this environment.');
    }
    const data = request.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object' || Array.isArray(data)
      || Object.keys(data).some((key) => !['limit', 'cursor'].includes(key))
      || (data.limit !== undefined && (!Number.isSafeInteger(data.limit)
        || Number(data.limit) < 1 || Number(data.limit) > 50))
      || (data.cursor !== undefined && data.cursor !== null
        && (typeof data.cursor !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(data.cursor)))) {
      throw new HttpsError('invalid-argument', 'Invalid vehicle directory request.');
    }
    let context;
    try {
      context = await resolveAuthenticatedStaffContext(request.rawRequest.headers.authorization, auth, memberships);
    } catch (error) {
      if (error instanceof StaffAuthenticationError) throw new HttpsError('unauthenticated', 'A verified staff sign-in is required.');
      throw new HttpsError('permission-denied', 'Canonical staff membership could not be verified.');
    }
    const membership = context.membership;
    if (!context.identity?.uid || !membership.found || membership.membership.status !== 'active'
      || membership.membership.uid !== context.identity.uid
      || !['viewer', 'responder', 'dispatcher', 'admin'].includes(membership.membership.role)
      || !Array.isArray(membership.membership.stationIds) || membership.membership.stationIds.length > 30
      || (membership.membership.role !== 'admin' && membership.membership.stationIds.length === 0)) {
      throw new HttpsError('permission-denied', 'Active staff membership is required.');
    }
    try {
      return await directoryRepository.listVehicles({
        scope: {
          organizationId: membership.membership.organizationId,
          role: membership.membership.role,
          stationIds: membership.membership.stationIds,
        },
        limit: data.limit === undefined ? 25 : Number(data.limit),
        ...(typeof data.cursor === 'string' ? { cursor: data.cursor } : {}),
      });
    } catch {
      throw new HttpsError('permission-denied', 'Vehicle directory could not be loaded.');
    }
  },
);


/**
 * A signed-in citizen may read only the minimal status of their own citizen SOS.
 * It does not reveal exact location, narrative, caller details or staff routing.
 */
export const getMyCitizenIncidentStatus = onCall(
  {
    timeoutSeconds: 10,
    maxInstances: 5,
    enforceAppCheck: shouldEnforceAppCheck(process.env),
  },
  async (request) => {
    requireBoundedCallablePayload(request.data);
    const incidentId = parseCallableResourceId(request.data, 'incidentId');
    if (!incidentId) {
      throw new HttpsError('invalid-argument', 'A valid incident ID is required.');
    }

    let citizen;
    try {
      citizen = await authenticateFirebaseCitizenRequest(
        request.rawRequest.headers.authorization,
        auth,
      );
    } catch {
      throw new HttpsError('unauthenticated', 'A valid, active citizen sign-in is required.');
    }

    let incident;
    try {
      incident = await operationalResources.findById('incidents', incidentId);
    } catch {
      throw new HttpsError('not-found', 'Incident status is unavailable.');
    }
    if (!incident || !canReadCitizenIncidentStatus(citizen.uid, incident.data)) {
      // Same response for absent and non-owned IDs prevents record enumeration.
      throw new HttpsError('not-found', 'Incident status is unavailable.');
    }
    if (!incident.data || typeof incident.data !== 'object' || Array.isArray(incident.data)) {
      throw new HttpsError('not-found', 'Incident status is unavailable.');
    }
    return toPublicIncidentSummary(incidentId, incident.data as Record<string, unknown>);
  },
);
