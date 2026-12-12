import { DemoFeatureUnavailable } from './DemoFeatureUnavailable';

/**
 * Device GPS sharing is disabled in the non-operational demo.
 * Do not request browser geolocation or write device coordinates to Firestore.
 */
export function DeviceGpsShare({ vehicleId, callsign }: { vehicleId: string; callsign: string }) {
  void vehicleId;
  void callsign;
  return (
    <DemoFeatureUnavailable
      title="Device GPS sharing is unavailable"
      description="This demo does not request device location permissions, collect GPS fixes, or transmit device coordinates to a vehicle or responder record."
    />
  );
}
