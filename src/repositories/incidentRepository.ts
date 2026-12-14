import type { Incident } from '@/data/mockData';

export type IncidentDataSource = 'demo' | 'trusted_backend';
export type IncidentFreshness = 'live' | 'stale' | 'unavailable';

export interface IncidentPage {
  items: Incident[];
  nextCursor: string | null;
  source: IncidentDataSource;
  freshness: IncidentFreshness;
  observedAt: string | null;
}

export interface ListIncidentsInput {
  limit: number;
  cursor?: string | null;
}

/**
 * Application boundary for incident reads.
 *
 * Dashboard components must not call the Firebase Web SDK or query Firestore
 * directly. A future trusted-backend adapter must call an authenticated,
 * App-Check-protected, bounded server projection. The current adapter is
 * intentionally unavailable because no paginated incident-feed callable has
 * passed the required authorization and contract tests.
 */
export interface IncidentRepository {
  listIncidents(input: ListIncidentsInput): Promise<IncidentPage>;
}

export class IncidentRepositoryError extends Error {
  constructor(
    readonly code: 'not_configured' | 'permission_denied' | 'unavailable',
  ) {
    super(code);
    this.name = 'IncidentRepositoryError';
  }
}

/**
 * Fail-closed adapter used until a trusted incident-list projection exists.
 * It never falls back to browser Firestore, local storage, or fabricated data.
 */
export const unavailableIncidentRepository: IncidentRepository = {
  async listIncidents() {
    throw new IncidentRepositoryError('not_configured');
  },
};

/** The active adapter remains unavailable until the trusted read contract is approved. */
export const incidentRepository: IncidentRepository = unavailableIncidentRepository;
