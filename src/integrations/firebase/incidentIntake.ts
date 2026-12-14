import { getFunctions, httpsCallable } from 'firebase/functions';
import { auth, ensureUser } from './contacts';
import { firebaseApp } from './client';

export type SosCategory = 'fire' | 'smoke' | 'medical' | 'hazard' | 'other';

export type CitizenSosResult = {
  incidentId: string;
  status: 'persisted';
  replayed: boolean;
};

export class CitizenSosError extends Error {
  constructor(
    message: string,
    readonly code: 'auth' | 'location-denied' | 'location-unavailable' | 'location-timeout' | 'network' | 'server',
  ) {
    super(message);
    this.name = 'CitizenSosError';
  }
}

const pendingDrafts = new Map<string, Record<string, unknown>>();

function getCurrentPosition(): Promise<GeolocationPosition> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.reject(new CitizenSosError('Location is not available on this device.', 'location-unavailable'));
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, (error) => {
      if (error.code === error.PERMISSION_DENIED) {
        reject(new CitizenSosError('Location permission was denied. No SOS report was submitted.', 'location-denied'));
      } else if (error.code === error.TIMEOUT) {
        reject(new CitizenSosError('Location request timed out. No SOS report was submitted.', 'location-timeout'));
      } else {
        reject(new CitizenSosError('Current location is unavailable. No SOS report was submitted.', 'location-unavailable'));
      }
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  });
}

/**
 * Obtains a fresh browser-approved location and submits it through the
 * trusted Firebase callable. The request ID must be reused for retries.
 */
export async function submitCitizenSos(input: {
  requestId: string;
  category: SosCategory;
  description?: string;
}): Promise<CitizenSosResult> {
  try {
    await ensureUser();
  } catch {
    throw new CitizenSosError('A citizen session could not be established. No SOS was submitted.', 'auth');
  }
  const user = auth.currentUser;
  if (!user) throw new CitizenSosError('A citizen session is required. No SOS was submitted.', 'auth');
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.requestId)) {
    throw new CitizenSosError('The SOS request could not be identified safely.', 'server');
  }
  let draft = pendingDrafts.get(input.requestId);
  if (!draft) {
    const position = await getCurrentPosition();
    const description = input.description?.trim();
    draft = {
      category: input.category,
      location: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracyMeters: position.coords.accuracy,
      },
      ...(description ? { description } : {}),
    };
    pendingDrafts.set(input.requestId, draft);
  }
  try {
    const callable = httpsCallable<
      { requestId: string; draft: Record<string, unknown> },
      CitizenSosResult
    >(getFunctions(firebaseApp), 'submitCitizenSos');
    const response = await callable({ requestId: input.requestId, draft });
    if (!response.data?.incidentId || response.data.status !== 'persisted') {
      throw new CitizenSosError('The server did not confirm incident persistence.', 'server');
    }
    pendingDrafts.delete(input.requestId);
    return response.data;
  } catch (error) {
    if (error instanceof CitizenSosError) throw error;
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code) : '';
    if (code.includes('unavailable') || code.includes('deadline-exceeded')) {
      throw new CitizenSosError('Network or backend unavailable. Your SOS was not confirmed; retry using the same request.', 'network');
    }
    throw new CitizenSosError('SOS could not be saved. No success has been reported; please retry.', 'server');
  }
}
