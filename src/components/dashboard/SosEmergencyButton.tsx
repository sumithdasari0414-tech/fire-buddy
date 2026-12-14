import { Siren } from 'lucide-react';

/**
 * SOS activation is deliberately unavailable in this non-operational demo.
 * This component is a safe placeholder only: it has no timer, confirmation,
 * geolocation, notification, or backend side effect.
 */
export function SosEmergencyButton() {
  return (
    <div
      role="note"
      aria-label="SOS activation unavailable"
      className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300"
    >
      <Siren className="h-4 w-4" aria-hidden="true" />
      SOS ACTIVATION DISABLED IN DEMO
    </div>
  );
}
