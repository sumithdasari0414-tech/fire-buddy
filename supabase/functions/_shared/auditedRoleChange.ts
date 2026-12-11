export interface AuditedRoleChange {
  writeIntent: () => Promise<void>;
  applyClaims: () => Promise<void>;
  revokeTokens: () => Promise<void>;
  writeApplied: () => Promise<void>;
  markCompleted?: () => Promise<void>;
  markForReview?: () => Promise<void>;
}

/**
 * Runs the non-transactional identity change in a fail-closed, auditable order.
 * Any failure, including final request-state persistence, triggers the supplied
 * reconciliation marker. Marker failure never hides the original error.
 */
export async function runAuditedRoleChange(change: AuditedRoleChange): Promise<void> {
  try {
    await change.writeIntent();
    await change.applyClaims();
    await change.revokeTokens();
    await change.writeApplied();
    await change.markCompleted?.();
  } catch (error) {
    try {
      await change.markForReview?.();
    } catch {
      // Preserve the triggering failure; the durable intent remains for review.
    }
    throw error;
  }
}
