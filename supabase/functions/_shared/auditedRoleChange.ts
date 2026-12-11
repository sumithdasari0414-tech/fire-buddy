export interface AuditedRoleChange {
  writeIntent: () => Promise<void>;
  applyClaims: () => Promise<void>;
  revokeTokens: () => Promise<void>;
  writeApplied: () => Promise<void>;
}

/**
 * Enforces an auditable sequence around non-transactional Firebase Auth changes.
 * An intent must be durable before claims change; completion is recorded only
 * after claims are applied and refresh tokens are revoked. Failures propagate
 * so callers cannot report success or silently retry an ambiguous operation.
 */
export async function runAuditedRoleChange(change: AuditedRoleChange): Promise<void> {
  await change.writeIntent();
  await change.applyClaims();
  await change.revokeTokens();
  await change.writeApplied();
}
