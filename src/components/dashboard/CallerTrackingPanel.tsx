import { DemoFeatureUnavailable } from './DemoFeatureUnavailable';

export function CallerTrackingPanel() {
  return (
    <DemoFeatureUnavailable
      title="Caller tracking is unavailable"
      description="This demonstration does not collect, display, or process caller identities, phone numbers, call records, or precise caller locations."
    />
  );
}
