import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { DuplicateReviewPanel } from '@/components/dashboard/DuplicateReviewPanel';

const mocks = vi.hoisted(() => ({
  getMyStaffContext: vi.fn(),
  listPendingDuplicateCandidates: vi.fn(),
  createDuplicateCandidate: vi.fn(),
  reviewDuplicateCandidate: vi.fn(),
}));

vi.mock('@/integrations/firebase/client', () => ({ isFirebaseConfigured: true }));
vi.mock('@/integrations/firebase/staffContext', () => ({ getMyStaffContext: mocks.getMyStaffContext }));
vi.mock('@/integrations/firebase/duplicateReview', () => ({
  listPendingDuplicateCandidates: mocks.listPendingDuplicateCandidates,
  createDuplicateCandidate: mocks.createDuplicateCandidate,
  reviewDuplicateCandidate: mocks.reviewDuplicateCandidate,
}));

describe('DuplicateReviewPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listPendingDuplicateCandidates.mockResolvedValue([]);
  });

  it('does not expose review controls to viewer role', async () => {
    mocks.getMyStaffContext.mockResolvedValue({
      uid: 'viewer-1', organizationId: 'org-1', role: 'viewer', stationIds: ['station-1'],
    });
    render(<DuplicateReviewPanel />);
    expect(await screen.findByText('Dispatcher or administrator membership is required.')).toBeTruthy();
    expect(screen.queryByText('Create a review candidate')).toBeNull();
    expect(mocks.listPendingDuplicateCandidates).not.toHaveBeenCalled();
  });

  it('loads the queue for an authorised dispatcher', async () => {
    mocks.getMyStaffContext.mockResolvedValue({
      uid: 'dispatcher-1', organizationId: 'org-1', role: 'dispatcher', stationIds: ['station-1'],
    });
    render(<DuplicateReviewPanel />);
    await waitFor(() => expect(mocks.listPendingDuplicateCandidates).toHaveBeenCalledWith(25));
    expect(screen.getByText('Create a review candidate')).toBeTruthy();
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
  });

  it('surfaces the backend feature flag as disabled without showing live records', async () => {
    mocks.getMyStaffContext.mockResolvedValue({
      uid: 'dispatcher-1', organizationId: 'org-1', role: 'dispatcher', stationIds: ['station-1'],
    });
    mocks.listPendingDuplicateCandidates.mockRejectedValue(new Error('failed-precondition'));
    render(<DuplicateReviewPanel />);
    expect(await screen.findByText('The duplicate-review feature is disabled on this backend.')).toBeTruthy();
  });
});
