import { DemoFeatureUnavailable } from './DemoFeatureUnavailable';

export function StaffAccessPanel() {
  return (
    <DemoFeatureUnavailable
      title="Staff administration is unavailable"
      description="Staff sign-in, account creation, role assignment, and privileged administration are disabled in this public demonstration. Configure and verify a separate owner-controlled staging environment before testing staff identity."
    />
  );
}
