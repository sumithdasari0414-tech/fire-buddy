import { DemoFeatureUnavailable } from './DemoFeatureUnavailable';

export function EmergencyResponsePanel() {
  return (
    <DemoFeatureUnavailable
      title="Emergency response recommendations are unavailable"
      description="This demonstration does not rank real emergency facilities, responder vehicles, routes, or arrival times. Do not use it to make emergency decisions."
    />
  );
}
