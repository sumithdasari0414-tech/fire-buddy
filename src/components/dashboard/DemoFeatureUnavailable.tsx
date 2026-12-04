import { AlertTriangle } from 'lucide-react';

export function DemoFeatureUnavailable({ title, description }: {
  title: string;
  description: string;
}) {
  return (
    <section
      className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"
      role="status"
      aria-live="polite"
    >
      <AlertTriangle className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
      <p className="text-[10px] font-mono uppercase tracking-wide text-amber-300">
        Disabled in this non-operational demo
      </p>
    </section>
  );
}
