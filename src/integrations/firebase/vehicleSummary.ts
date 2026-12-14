import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp, isFirebaseConfigured } from './client';
import { parsePublicVehicleSummary, type PublicVehicleSummary } from './vehicleSummaryContract';
import { isValidFirebaseDocumentId } from './resourceId';

export type VehicleSummaryClientErrorCode =
  | 'backend_not_configured'
  | 'sign_in_required'
  | 'vehicle_id_invalid'
  | 'vehicle_summary_unavailable';

export class VehicleSummaryClientError extends Error {
  constructor(readonly code: VehicleSummaryClientErrorCode) {
    super(code);
    this.name = 'VehicleSummaryClientError';
  }
}

export async function getAuthorizedVehicleSummary(vehicleId: string): Promise<PublicVehicleSummary> {
  if (!isFirebaseConfigured) throw new VehicleSummaryClientError('backend_not_configured');
  if (!isValidFirebaseDocumentId(vehicleId)) {
    throw new VehicleSummaryClientError('vehicle_id_invalid');
  }
  if (!getAuth(firebaseApp).currentUser) throw new VehicleSummaryClientError('sign_in_required');

  try {
    const callable = httpsCallable<{ vehicleId: string }, unknown>(
      getFunctions(firebaseApp, 'us-central1'),
      'getAuthorizedVehicleSummary',
      { timeout: 10_000 },
    );
    const response = await callable({ vehicleId });
    return parsePublicVehicleSummary(response.data, vehicleId);
  } catch {
    throw new VehicleSummaryClientError('vehicle_summary_unavailable');
  }
}
