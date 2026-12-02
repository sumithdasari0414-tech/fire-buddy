import { Siren } from 'lucide-react';

/**
 * SOS records remain unavailable in the client until a trusted staff identity
 * bridge and server-enforced authorization are implemented and verified.
 *
 * Do not add client-side reads, subscriptions, or status mutations here. UI
 * visibility is not an authorization boundary.
 */
export function SosAlertsPanel() {
  return (
    <section
      className="flex h-full flex-col items-center justify-center p-6 text-center"
      role="status"
      aria-live="polite"
    >
      <Siren className="mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-sm font-semibold">SOS feed unavailable</h2>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">
        Trusted staff access has not been configured and verified. No caller
        names, phone numbers, locations, or SOS records are displayed here.
      </p>
    </section>
  );
}
