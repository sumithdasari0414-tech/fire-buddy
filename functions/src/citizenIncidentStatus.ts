const SAFE_UID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/** Only the authenticated owner of a citizen_sos report may read its status. */
export function canReadCitizenIncidentStatus(uid: string, rawIncident: unknown): boolean {
  if (typeof uid !== 'string' || !SAFE_UID.test(uid)
    || !rawIncident || typeof rawIncident !== 'object' || Array.isArray(rawIncident)) return false;
  const incident = rawIncident as Record<string, unknown>;
  return incident.source === 'citizen_sos'
    && typeof incident.createdByUid === 'string'
    && incident.createdByUid === uid;
}
