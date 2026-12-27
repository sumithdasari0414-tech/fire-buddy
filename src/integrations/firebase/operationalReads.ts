/**
 * Read-only client for the trusted, bounded operational projections.
 *
 * This module deliberately exposes no Firestore browser reads and no mutation
 * commands. The Firebase callable SDK supplies the signed-in user's ID token
 * and, when configured, the App Check token. Backend authorization remains
 * authoritative; a successful sign-in alone does not grant operational access.
 */
import { getFunctions, httpsCallable } from 'firebase/functions';
import { auth } from './contacts';
import { firebaseApp, isFirebaseConfigured } from './client';

export const OPERATIONAL_READ_PAGE_DEFAULT = 25;
export const OPERATIONAL_READ_PAGE_MAX = 50;

export interface OperationalReadPageRequest {
  pageSize?: number;
  cursor?: string;
}

export interface OperationalIncidentSnapshot {
  id: string;
  organizationId: string;
  stationId: string;
  version: number;
  status: string;
  provenance: 'verified-backend';
  schemaVersion?: number;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  createdAt?: string;
  updatedAt?: string;
}

export interface OperationalDispatchSnapshot {
  id: string;
  organizationId: string;
  stationId: string;
  incidentId: string;
  version: number;
  incidentVersion: number;
  status: 'draft' | 'pending-approval' | 'approved' | 'cancelled';
  provenance: 'verified-backend';
  createdAt?: string;
  updatedAt?: string;
}

export interface OperationalReadPage<T> {
  items: T[];
  pageSize: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export class OperationalReadClientError extends Error {
  constructor(
    readonly code: 'not_configured' | 'unauthenticated' | 'invalid_request' | 'permission_denied' | 'unavailable' | 'invalid_response',
  ) {
    super(code);
    this.name = 'OperationalReadClientError';
  }
}

const SAFE_CURSOR = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function validateRequest(input: OperationalReadPageRequest = {}): OperationalReadPageRequest {
  const pageSize = input.pageSize ?? OPERATIONAL_READ_PAGE_DEFAULT;
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > OPERATIONAL_READ_PAGE_MAX) {
    throw new OperationalReadClientError('invalid_request');
  }
  if (input.cursor !== undefined && !SAFE_CURSOR.test(input.cursor)) {
    throw new OperationalReadClientError('invalid_request');
  }
  return {
    pageSize,
    ...(input.cursor !== undefined ? { cursor: input.cursor } : {}),
  };
}

function validatePage<T>(value: unknown): OperationalReadPage<T> {
  if (value === null || typeof value !== 'object') {
    throw new OperationalReadClientError('invalid_response');
  }
  const page = value as Record<string, unknown>;
  if (!Array.isArray(page.items) ||
      !Number.isSafeInteger(page.pageSize) ||
      typeof page.hasMore !== 'boolean' ||
      !(page.nextCursor === null || typeof page.nextCursor === 'string')) {
    throw new OperationalReadClientError('invalid_response');
  }
  if (typeof page.nextCursor === 'string' && !SAFE_CURSOR.test(page.nextCursor)) {
    throw new OperationalReadClientError('invalid_response');
  }
  return page as unknown as OperationalReadPage<T>;
}

function requireOperationalSession(): void {
  if (!isFirebaseConfigured) throw new OperationalReadClientError('not_configured');
  if (!auth.currentUser || auth.currentUser.isAnonymous) {
    throw new OperationalReadClientError('unauthenticated');
  }
}

function mapCallableError(error: unknown): OperationalReadClientError {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code)
    : '';
  if (code.includes('unauthenticated')) return new OperationalReadClientError('unauthenticated');
  if (code.includes('permission-denied')) return new OperationalReadClientError('permission_denied');
  if (code.includes('invalid-argument')) return new OperationalReadClientError('invalid_request');
  return new OperationalReadClientError('unavailable');
}

/** Lists only records authorized by the server-derived staff membership scope. */
export async function listAuthorizedIncidentSnapshots(
  input: OperationalReadPageRequest = {},
): Promise<OperationalReadPage<OperationalIncidentSnapshot>> {
  requireOperationalSession();
  const request = validateRequest(input);
  try {
    const callable = httpsCallable<OperationalReadPageRequest, OperationalReadPage<OperationalIncidentSnapshot>>(
      getFunctions(firebaseApp),
      'listAuthorizedIncidentSnapshots',
    );
    const response = await callable(request);
    return validatePage<OperationalIncidentSnapshot>(response.data);
  } catch (error) {
    if (error instanceof OperationalReadClientError) throw error;
    throw mapCallableError(error);
  }
}

/** Lists only dispatches whose linked incident is still authorized by the server. */
export async function listAuthorizedDispatchSnapshots(
  input: OperationalReadPageRequest = {},
): Promise<OperationalReadPage<OperationalDispatchSnapshot>> {
  requireOperationalSession();
  const request = validateRequest(input);
  try {
    const callable = httpsCallable<OperationalReadPageRequest, OperationalReadPage<OperationalDispatchSnapshot>>(
      getFunctions(firebaseApp),
      'listAuthorizedDispatchSnapshots',
    );
    const response = await callable(request);
    return validatePage<OperationalDispatchSnapshot>(response.data);
  } catch (error) {
    if (error instanceof OperationalReadClientError) throw error;
    throw mapCallableError(error);
  }
}
