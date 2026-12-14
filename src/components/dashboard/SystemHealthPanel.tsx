const healthItems = [
  { label: 'Application runtime', state: 'SIMULATED', detail: 'Demo-only interface; not an operational system.' },
  { label: 'Displayed records', state: 'SYNTHETIC / UNVERIFIED', detail: 'Sample data must not be treated as live incidents.' },
  { label: 'Trusted incident feed', state: 'UNAVAILABLE', detail: 'No approved read adapter is configured.' },
  { label: 'External dispatch', state: 'NOT CONNECTED', detail: 'No provider submission or responder mobilisation is possible.' },
  { label: 'Hosted monitoring', state: 'NOT CONNECTED', detail: 'No verified backend health probe or alert routing is configured.' },
  { label: 'Duplicate review', state: 'DISABLED BY DEFAULT', detail: 'Human-review callables require an explicit environment feature flag and acceptance review.' },
  { label: 'Backup restoration', state: 'NOT VERIFIED', detail: 'No restoration exercise has been recorded.' },
] as const;

/**
 * Visible configuration/assurance summary. These are explicit demo states,
 * not live health checks and must never be rendered as verified uptime.
 */
export function SystemHealthPanel() {
  return (
    <section
      aria-label="System health"
      className="border-b border-border bg-card/60 px-4 py-2"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-[10px] font-bold tracking-widest text-muted-foreground">SYSTEM STATUS</h2>
        <p className="text-[10px] font-mono text-warning">DEMO INDICATORS — NOT LIVE HEALTH PROBES</p>
      </div>
      <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {healthItems.map((item) => (
          <li key={item.label} className="min-w-0 rounded border border-border/70 bg-background/50 px-2 py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-foreground">{item.label}</span>
              <span className="text-[9px] font-mono text-warning">{item.state}</span>
            </div>
            <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{item.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
