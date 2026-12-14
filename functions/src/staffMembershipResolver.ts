/**
 * Canonical staff membership resolution.
 *
 * The repository implementation must use Firebase Admin Firestore only.
 * The resolver intentionally fails closed when a UID has zero or multiple
 * organization memberships; account-to-organization selection is not yet an
 * approved product rule. It never accepts an organization ID from a request.
 */
import { parseCanonicalStaffMembership } from './staffMembership';
import type { CanonicalStaffMembership } from './staffAuthorization';

export interface StaffMembershipDocument {
  path: string;
  data: unknown;
}

export interface StaffMembershipRepository {
  findMembershipDocumentsByUid(uid: string): Promise<readonly StaffMembershipDocument[]>;
}

export type StaffMembershipResolution =
  | { found: true; membership: CanonicalStaffMembership; documentPath: string }
  | {
      found: false;
      reason:
        | 'identity_uid_invalid'
        | 'membership_missing'
        | 'membership_ambiguous'
        | 'membership_path_invalid'
        | 'membership_document_invalid'
        | 'membership_lookup_failed';
    };

function expectedOrganizationFromPath(path: string, uid: string): string | null {
  const segments = path.split('/');
  if (segments.length !== 4 || segments[0] !== 'organizations'
    || segments[1].trim().length === 0 || segments[2] !== 'staff'
    || segments[3] !== uid) return null;
  return segments[1];
}

export async function resolveCanonicalStaffMembership(
  uid: string,
  repository: StaffMembershipRepository,
): Promise<StaffMembershipResolution> {
  if (typeof uid !== 'string' || uid.length === 0 || uid.length > 128
    || uid.trim() !== uid || uid.includes('/')) {
    return { found: false, reason: 'identity_uid_invalid' };
  }
  // Reject C0, DEL and C1 controls before the trusted repository query.
  // eslint-disable-next-line no-control-regex
  if (/[\\u0000-\\u001f\\u007f-\\u009f]/.test(uid)) {
    return { found: false, reason: 'identity_uid_invalid' };
  }

  let documents: readonly StaffMembershipDocument[];
  try {
    documents = await repository.findMembershipDocumentsByUid(uid);
  } catch {
    return { found: false, reason: 'membership_lookup_failed' };
  }

  if (documents.length === 0) return { found: false, reason: 'membership_missing' };
  // Until multi-organization selection is explicitly designed, never pick the
  // first result or trust a caller-provided organization selector.
  if (documents.length !== 1) return { found: false, reason: 'membership_ambiguous' };

  const document = documents[0];
  const pathOrganizationId = expectedOrganizationFromPath(document.path, uid);
  if (!pathOrganizationId) return { found: false, reason: 'membership_path_invalid' };

  const parsed = parseCanonicalStaffMembership(uid, document.data);
  if (!parsed.valid || parsed.membership.organizationId !== pathOrganizationId) {
    return { found: false, reason: 'membership_document_invalid' };
  }

  return {
    found: true,
    membership: parsed.membership,
    documentPath: document.path,
  };
}
