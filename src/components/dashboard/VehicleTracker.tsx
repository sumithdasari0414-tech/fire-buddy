import { DemoFeatureUnavailable } from './DemoFeatureUnavailable';

export function VehicleTracker() {
  return (
    <DemoFeatureUnavailable
      title="Fleet and GPS tracking are unavailable"
      description="This demonstration does not read, share, or display responder vehicle locations, assignments, movement, or telemetry."
    />
  );
}
