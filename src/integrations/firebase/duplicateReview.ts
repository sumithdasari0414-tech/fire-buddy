import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { firebaseApp, isFirebaseConfigured } from './client';

export interface DuplicateCandidate {
  candidateId: string;
  firstIncidentId: string;
  secondIncidentId: string;
  organizationId: string;
  stationId: string;
  category: string;
  timeDifferenceMinutes: number;
  status: 'pending-review';
  createdAt: string;
}
export type DuplicateReviewDecision = 'confirmed-duplicate' | 'distinct-incidents' | 'deferred';

export class DuplicateReviewClientError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'DuplicateReviewClientError';
  }
}

function requireSignedInBackend() {
  if (!isFirebaseConfigured) throw new DuplicateReviewClientError('backend_not_configured');
  if (!getAuth(firebaseApp).currentUser) throw new DuplicateReviewClientError('sign_in_required');
  return getFunctions(firebaseApp, 'us-central1');
}

function parseCandidate(value: unknown): DuplicateCandidate {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new DuplicateReviewClientError('candidate_response_invalid');
  }
  const item = value as Record<string, unknown>;
  const safeId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(id);
  if (!safeId(item.candidateId) || !safeId(item.firstIncidentId) ||
      !safeId(item.secondIncidentId) || item.firstIncidentId === item.secondIncidentId ||
      !safeId(item.organizationId) || !safeId(item.stationId) ||
      typeof item.category !== 'string' || item.category.length < 1 || item.category.length > 80 ||
      !Number.isFinite(item.timeDifferenceMinutes) || Number(item.timeDifferenceMinutes) < 0 ||
      Number(item.timeDifferenceMinutes) > 60 || item.status !== 'pending-review' ||
      typeof item.createdAt !== 'string' || !Number.isFinite(Date.parse(item.createdAt))) {
    throw new DuplicateReviewClientError('candidate_response_invalid');
  }
  return {
    candidateId: item.candidateId,
    firstIncidentId: item.firstIncidentId,
    secondIncidentId: item.secondIncidentId,
    organizationId: item.organizationId,
    stationId: item.stationId,
    category: item.category,
    timeDifferenceMinutes: Number(item.timeDifferenceMinutes),
    status: 'pending-review',
    createdAt: item.createdAt,
  };
}

export async function listPendingDuplicateCandidates(limit = 25): Promise<DuplicateCandidate[]> {
  const functions = requireSignedInBackend();
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    throw new DuplicateReviewClientError('invalid_limit');
  }
  try {
    const callable = httpsCallable<{ limit: number }, unknown>(
      functions, 'listPendingDuplicateCandidates', { timeout: 10_000 },
    );
    const response = await callable({ limit });
    const data = response.data as Record<string, unknown>;
    if (!data || !Array.isArray(data.candidates)) {
      throw new DuplicateReviewClientError('queue_response_invalid');
    }
    return data.candidates.map(parseCandidate);
  } catch (error) {
    if (error instanceof DuplicateReviewClientError) throw error;
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'unavailable';
    throw new DuplicateReviewClientError(code.replace(/^functions\//, ''));
  }
}

export async function createDuplicateCandidate(firstIncidentId: string, secondIncidentId: string) {
  const functions = requireSignedInBackend();
  const safeId = (id: string) => /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(id);
  if (!safeId(firstIncidentId) || !safeId(secondIncidentId) || firstIncidentId === secondIncidentId) {
    throw new DuplicateReviewClientError('invalid_incident_ids');
  }
  try {
    const callable = httpsCallable<{ firstIncidentId: string; secondIncidentId: string }, unknown>(
      functions, 'createDuplicateCandidate', { timeout: 10_000 },
    );
    const response = await callable({ firstIncidentId, secondIncidentId });
    const data = response.data as Record<string, unknown>;
    if (!data || typeof data.candidateId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(data.candidateId) || data.status !== 'pending-review') {
      throw new DuplicateReviewClientError('create_response_invalid');
    }
    return { candidateId: data.candidateId, status: 'pending-review' as const };
  } catch (error) {
    if (error instanceof DuplicateReviewClientError) throw error;
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'unavailable';
    throw new DuplicateReviewClientError(code.replace(/^functions\//, ''));
  }
}

export async function reviewDuplicateCandidate(
  candidateId: string,
  decision: DuplicateReviewDecision,
  reason: string,
) {
  const functions = requireSignedInBackend();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(candidateId) ||
      !['confirmed-duplicate', 'distinct-incidents', 'deferred'].includes(decision) ||
      reason.trim().length < 8 || reason.length > 500) {
    throw new DuplicateReviewClientError('invalid_review');
  }
  try {
    const callable = httpsCallable<{
      candidateId: string; decision: DuplicateReviewDecision; reason: string;
    }, unknown>(functions, 'reviewDuplicateCandidate', { timeout: 10_000 });
    const response = await callable({ candidateId, decision, reason: reason.trim() });
    const data = response.data as Record<string, unknown>;
    if (!data || data.candidateId !== candidateId || data.decision !== decision || data.status !== 'reviewed') {
      throw new DuplicateReviewClientError('review_response_invalid');
    }
    return { candidateId, decision, status: 'reviewed' as const };
  } catch (error) {
    if (error instanceof DuplicateReviewClientError) throw error;
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'unavailable';
    throw new DuplicateReviewClientError(code.replace(/^functions\//, ''));
  }
}
