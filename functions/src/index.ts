import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { StaffAuthenticationError, authenticateFirebaseStaffRequest } from './authentication';
import { FirebaseAdminStaffAuthAdapter } from './firebaseAdminAuthAdapter';
import { FirebaseAdminStaffMembershipRepository } from './firebaseAdminMembershipRepository';
import { FirebaseAdminOperationalResourceRepository } from './firebaseAdminOperationalResourceRepository';
import { authorizeStaffForOperationalResource } from './operationalAuthorization';
import { toPublicIncidentSummary } from './incidentSummary';
import { toPublicStationSummary } from './stationSummary';
import { toPublicVehicleSummary } from './vehicleSummary';
import { toPublicAlertSummary } from './alertSummary';
import { toPublicDispatchSummary } from './dispatchSummary';
import { toPublicIncidentSources } from './incidentSources';
import { FirebaseAdminIncidentSourceRepository } from './firebaseAdminIncidentSourceRepository';
import { resolveAuthenticatedStaffContext } from './staffContext';
import { toPublicActiveStaffContext } from './staffContextResponse';
import { parseCallableResourceId } from './callableInput';
import { shouldEnforceAppCheck } from './appCheckPolicy';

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
    const incidentId = parseCallableResourceId(request.data, 'incidentId');
    if (!incidentId) {
      throw new HttpsError('invalid-argument', 'A valid incident ID is required.');
    }

    try {
      // Verify the token and disabled state before any operational read.
      const authenticated = await authenticateFirebaseStaffRequest(
        request.rawRequest.headers.authorization,
        auth,
      );
      const authorization = await authorizeStaffForOperationalResource({
        identity: authenticated.identity,
        authUserDisabled: authenticated.authUserDisabled,
        collection: 'incidents',
        resourceId: incidentId,
        allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
        membershipRepository: memberships,
        resourceRepository: operationalResources,
      });

      if (!authorization.authorized) {
        // Deliberately avoid revealing whether a cross-scope record exists.
        throw new HttpsError('permission-denied', 'Incident access is not permitted.');
      }
      return toPublicIncidentSummary(
        authorization.resource.resourceId,
        authorization.resource.data,
      );
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error instanceof StaffAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A valid verified staff sign-in is required.');
      }
      throw new HttpsError('permission-denied', 'Incident access could not be verified.');
    }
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
    const stationId = parseCallableResourceId(request.data, 'stationId');
    if (!stationId) {
      throw new HttpsError('invalid-argument', 'A valid station ID is required.');
    }

    try {
      const authenticated = await authenticateFirebaseStaffRequest(
        request.rawRequest.headers.authorization,
        auth,
      );
      const authorization = await authorizeStaffForOperationalResource({
        identity: authenticated.identity,
        authUserDisabled: authenticated.authUserDisabled,
        collection: 'stations',
        resourceId: stationId,
        allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
        membershipRepository: memberships,
        resourceRepository: operationalResources,
      });
      if (!authorization.authorized) {
        throw new HttpsError('permission-denied', 'Station access is not permitted.');
      }
      return toPublicStationSummary(
        authorization.resource.resourceId,
        authorization.resource.data,
      );
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error instanceof StaffAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A valid verified staff sign-in is required.');
      }
      throw new HttpsError('permission-denied', 'Station access could not be verified.');
    }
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
    const vehicleId = parseCallableResourceId(request.data, 'vehicleId');
    if (!vehicleId) {
      throw new HttpsError('invalid-argument', 'A valid vehicle ID is required.');
    }

    try {
      const authenticated = await authenticateFirebaseStaffRequest(
        request.rawRequest.headers.authorization,
        auth,
      );
      const authorization = await authorizeStaffForOperationalResource({
        identity: authenticated.identity,
        authUserDisabled: authenticated.authUserDisabled,
        collection: 'vehicles',
        resourceId: vehicleId,
        allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
        membershipRepository: memberships,
        resourceRepository: operationalResources,
      });
      if (!authorization.authorized) {
        throw new HttpsError('permission-denied', 'Vehicle access is not permitted.');
      }
      return toPublicVehicleSummary(
        authorization.resource.resourceId,
        authorization.resource.data,
      );
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error instanceof StaffAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A valid verified staff sign-in is required.');
      }
      throw new HttpsError('permission-denied', 'Vehicle access could not be verified.');
    }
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
    const alertId = parseCallableResourceId(request.data, 'alertId');
    if (!alertId) {
      throw new HttpsError('invalid-argument', 'A valid alert ID is required.');
    }

    try {
      const authenticated = await authenticateFirebaseStaffRequest(
        request.rawRequest.headers.authorization,
        auth,
      );
      const authorization = await authorizeStaffForOperationalResource({
        identity: authenticated.identity,
        authUserDisabled: authenticated.authUserDisabled,
        collection: 'alerts',
        resourceId: alertId,
        allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
        membershipRepository: memberships,
        resourceRepository: operationalResources,
      });
      if (!authorization.authorized) {
        throw new HttpsError('permission-denied', 'Alert access is not permitted.');
      }
      return toPublicAlertSummary(
        authorization.resource.resourceId,
        authorization.resource.data,
      );
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error instanceof StaffAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A valid verified staff sign-in is required.');
      }
      throw new HttpsError('permission-denied', 'Alert access could not be verified.');
    }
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
    const dispatchId = parseCallableResourceId(request.data, 'dispatchId');
    if (!dispatchId) {
      throw new HttpsError('invalid-argument', 'A valid dispatch ID is required.');
    }

    try {
      const authenticated = await authenticateFirebaseStaffRequest(
        request.rawRequest.headers.authorization,
        auth,
      );
      const authorization = await authorizeStaffForOperationalResource({
        identity: authenticated.identity,
        authUserDisabled: authenticated.authUserDisabled,
        collection: 'dispatches',
        resourceId: dispatchId,
        allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
        membershipRepository: memberships,
        resourceRepository: operationalResources,
      });
      if (!authorization.authorized) {
        throw new HttpsError('permission-denied', 'Dispatch access is not permitted.');
      }
      return toPublicDispatchSummary(
        authorization.resource.resourceId,
        authorization.resource.data,
      );
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error instanceof StaffAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A valid verified staff sign-in is required.');
      }
      throw new HttpsError('permission-denied', 'Dispatch access could not be verified.');
    }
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
    const incidentId = parseCallableResourceId(request.data, 'incidentId');
    if (!incidentId) {
      throw new HttpsError('invalid-argument', 'A valid incident ID is required.');
    }

    try {
      const authenticated = await authenticateFirebaseStaffRequest(
        request.rawRequest.headers.authorization,
        auth,
      );
      const authorization = await authorizeStaffForOperationalResource({
        identity: authenticated.identity,
        authUserDisabled: authenticated.authUserDisabled,
        collection: 'incidents',
        resourceId: incidentId,
        allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'],
        membershipRepository: memberships,
        resourceRepository: operationalResources,
      });
      if (!authorization.authorized) {
        throw new HttpsError('permission-denied', 'Incident source access is not permitted.');
      }
      const sourceDocuments = await incidentSources.findByIncidentId(incidentId);
      return {
        incidentId,
        sources: toPublicIncidentSources(sourceDocuments),
      };
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error instanceof StaffAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A valid verified staff sign-in is required.');
      }
      throw new HttpsError('permission-denied', 'Incident source access could not be verified.');
    }
  },
);

