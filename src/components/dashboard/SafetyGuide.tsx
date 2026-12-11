import { AlertTriangle, DoorOpen, PhoneCall, ShieldCheck } from 'lucide-react';

const guidance = [
  {
    title: 'Prioritize getting to safety',
    description: 'If there is an active fire or immediate danger, leave the affected area if you can do so safely. Do not stop to collect belongings.',
    icon: DoorOpen,
  },
  {
    title: 'Follow the actual site plan',
    description: 'Use posted evacuation maps, marked exits, alarms, and instructions from trained on-site personnel. This demo does not contain a verified building floor plan.',
    icon: ShieldCheck,
  },
  {
    title: 'Contact local emergency services',
    description: 'Once you are in a safe place, contact your local emergency number and follow the dispatcher’s instructions. This application does not place calls.',
    icon: PhoneCall,
  },
  {
    title: 'Do not re-enter',
    description: 'Stay in a safe area and do not re-enter an affected building until emergency personnel or the responsible authorities say it is safe.',
    icon: AlertTriangle,
  },
];

export function SafetyGuide() {
  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="border-b border-border p-4">
        <h2 className="text-sm font-bold tracking-tight">GENERAL SAFETY INFORMATION</h2>
        <p className="mt-1 text-xs text-muted-foreground">General reminders only — not a site-specific emergency plan or professional instruction.</p>
      </div>

      <div className="space-y-3 p-4">
        <div role="note" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
          FireBuddy is a non-operational demonstration. It does not know your building, current hazards, available exits, or local emergency response status.
        </div>
        {guidance.map(({ title, description, icon: Icon }) => (
          <section key={title} className="flex gap-3 rounded-lg border border-border bg-secondary p-4">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
