import { getFunctions, httpsCallable } from 'firebase/functions';
import { auth } from './contacts';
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

export function parseCitizenSosResult(value: unknown): CitizenSosResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new CitizenSosError('The server response could not be verified.', 'server');
  }
  const result = value as Record<string, unknown>;
  if (typeof result.incidentId !== 'string'
    || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(result.incidentId)
    || result.status !== 'persisted'
    || typeof result.replayed !== 'boolean') {
    throw new CitizenSosError('The server response could not be verified.', 'server');
  }
  return {
    incidentId: result.incidentId,
    status: 'persisted',
    replayed: result.replayed,
  };
}

function getCurrentPosition(): Promise<GeolocationPosition> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.reject(new CitizenSosError('Location is not available on this device.', 'location-unavailable'));
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, (error) => {
      if (error.code === 1) {
        reject(new CitizenSosError('Location permission was denied. No SOS report was submitted.', 'location-denied'));
      } else if (error.code === 3) {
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
  const user = auth.currentUser;
  if (!user || user.isAnonymous) {
    throw new CitizenSosError('Sign in with a non-anonymous citizen account before submitting an SOS report.', 'auth');
  }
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
      unknown
    >(getFunctions(firebaseApp), 'submitCitizenSos');
    const response = await callable({ requestId: input.requestId, draft });
    const result = parseCitizenSosResult(response.data);
    pendingDrafts.delete(input.requestId);
    return result;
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
