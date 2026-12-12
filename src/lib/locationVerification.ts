export interface VerifiableLocation {
  locationVerified?: boolean;
  location?: {
    lat?: unknown;
    lng?: unknown;
  } | null;
}

/** A location is displayable/routable only when explicitly verified and in range. */
export function hasVerifiedCoordinates(record: VerifiableLocation | null | undefined): boolean {
  if (!record || record.locationVerified !== true || !record.location) return false;
  const { lat, lng } = record.location;
  return typeof lat === 'number'
    && Number.isFinite(lat)
    && lat >= -90
    && lat <= 90
    && typeof lng === 'number'
    && Number.isFinite(lng)
    && lng >= -180
    && lng <= 180;
}
