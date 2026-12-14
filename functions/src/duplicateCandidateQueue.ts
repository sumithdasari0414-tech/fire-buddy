import type { BackendStaffRole } from './staffAuthorization';

export interface DuplicateCandidateScope {
  readonly organizationId: string;
  readonly role: BackendStaffRole;
  readonly stationIds: readonly string[];
}
export interface PublicDuplicateCandidate {
  readonly candidateId: string;
  readonly firstIncidentId: string;
  readonly secondIncidentId: string;
  readonly organizationId: string;
  readonly stationId: string;
  readonly category: string;
  readonly timeDifferenceMinutes: number;
  readonly status: 'pending-review';
  readonly createdAt: string;
}
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function parsePublicDuplicateCandidate(
  documentId: string,
  raw: unknown,
): PublicDuplicateCandidate | null {
  if (!SAFE_ID.test(documentId) || !raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  if (data.candidateId !== documentId || data.status !== 'pending-review' ||
      data.automaticAction !== 'none' ||
      typeof data.firstIncidentId !== 'string' || !SAFE_ID.test(data.firstIncidentId) ||
      typeof data.secondIncidentId !== 'string' || !SAFE_ID.test(data.secondIncidentId) ||
      data.firstIncidentId === data.secondIncidentId ||
      typeof data.organizationId !== 'string' || !SAFE_ID.test(data.organizationId) ||
      typeof data.stationId !== 'string' || !SAFE_ID.test(data.stationId) ||
      typeof data.category !== 'string' || data.category.length < 1 || data.category.length > 80 ||
      !Number.isFinite(data.timeDifferenceMinutes) ||
      Number(data.timeDifferenceMinutes) < 0 || Number(data.timeDifferenceMinutes) > 60 ||
      typeof data.createdAt !== 'string' || !Number.isFinite(Date.parse(data.createdAt))) return null;

  // Return an explicit allowlist. Never forward raw Firestore fields.
  return Object.freeze({
    candidateId: documentId,
    firstIncidentId: data.firstIncidentId,
    secondIncidentId: data.secondIncidentId,
    organizationId: data.organizationId,
    stationId: data.stationId,
    category: data.category,
    timeDifferenceMinutes: Number(data.timeDifferenceMinutes),
    status: 'pending-review',
    createdAt: data.createdAt,
  });
}

interface CandidateDocument {
  readonly id: string;
  data(): unknown;
}
interface CandidateSnapshot {
  readonly docs: readonly CandidateDocument[];
}
interface CandidateQuery {
  where(field: string, operator: '==' | 'in', value: unknown): CandidateQuery;
  orderBy(field: string, direction: 'asc' | 'desc'): CandidateQuery;
  limit(count: number): CandidateQuery;
  get(): Promise<CandidateSnapshot>;
}
interface DuplicateCandidateFirestore {
  collection(name: 'duplicateCandidates'): CandidateQuery;
}

export class FirebaseAdminDuplicateCandidateQueue {
  constructor(private readonly firestore: DuplicateCandidateFirestore) {}

  async listPending(
    scope: DuplicateCandidateScope,
    requestedLimit = 25,
  ): Promise<readonly PublicDuplicateCandidate[]> {
    if (!SAFE_ID.test(scope.organizationId) ||
        !['viewer', 'responder', 'dispatcher', 'admin'].includes(scope.role) ||
        !Number.isSafeInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 50) {
      throw new Error('Invalid duplicate candidate queue scope.');
    }
    if (scope.role !== 'admin' && scope.role !== 'dispatcher') {
      throw new Error('Duplicate candidate review role is required.');
    }
    if (scope.role !== 'admin' && (scope.stationIds.length === 0 ||
        scope.stationIds.length > 30 || scope.stationIds.some((id) => !SAFE_ID.test(id)))) {
      throw new Error('A bounded canonical station scope is required.');
    }

    let query = this.firestore.collection('duplicateCandidates')
      .where('organizationId', '==', scope.organizationId)
      .where('status', '==', 'pending-review')
      .orderBy('createdAt', 'desc');

    if (scope.role !== 'admin') {
      query = query.where('stationId', 'in', [...new Set(scope.stationIds)]);
    }

    const snapshot = await query.limit(requestedLimit).get();
    return snapshot.docs
      .map((document) => parsePublicDuplicateCandidate(document.id, document.data()))
      .filter((candidate): candidate is PublicDuplicateCandidate =>
        candidate !== null &&
        candidate.organizationId === scope.organizationId &&
        (scope.role === 'admin' || scope.stationIds.includes(candidate.stationId)))
      .slice(0, requestedLimit);
  }
}
