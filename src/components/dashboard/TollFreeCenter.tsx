import { DemoFeatureUnavailable } from './DemoFeatureUnavailable';

export function TollFreeCenter() {
  return (
    <DemoFeatureUnavailable
      title="Call handling is unavailable"
      description="No telephone service, call intake, caller identity, call recording, location tracing, or emergency dispatch is connected. This demo does not simulate incoming emergency calls or generate caller coordinates."
    />
  );
}
