// Read-only lifecycle timeline for FireBuddy's non-operational demo.
// Lifecycle state is descriptive only; this component must never write to Firestore.
import { LIFECYCLE, type LifecycleStatus } from '@/integrations/firebase/vehicles';

export function LifecycleControls({ status, statusVerified = false }: { incidentId: string; status: LifecycleStatus; statusVerified?: boolean }) {
  const index = statusVerified ? LIFECYCLE.indexOf(status) : -1;

  return (
    <section className="bg-secondary rounded-lg p-3" aria-label="Read-only incident lifecycle">
      <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-2">
        Response Lifecycle — read only
      </p>

      <div className="flex flex-wrap gap-1 mb-3" aria-label={statusVerified ? `Current lifecycle status: ${status.replace('_', ' ')}` : 'Lifecycle status unverified'}>
        {LIFECYCLE.map((step, stepIndex) => (
          <span
            key={step}
            aria-current={stepIndex === index ? 'step' : undefined}
            className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
              stepIndex < index
                ? 'bg-muted text-muted-foreground'
                : stepIndex === index
                  ? 'bg-primary/20 text-primary border border-primary/40'
                  : 'text-muted-foreground/50'
            }`}
          >
            {step.replace('_', ' ')}
          </span>
        ))}
      </div>

      <p role="note" className="text-[11px] leading-relaxed text-muted-foreground">
        {statusVerified ? 'Lifecycle state is source-verified. ' : 'The source lifecycle value is missing or unrecognized; no current step is asserted. '}
        Lifecycle updates are disabled in this non-operational demonstration. This view does not change incident,
        station, vehicle, or responder state.
      </p>
    </section>
  );
}
