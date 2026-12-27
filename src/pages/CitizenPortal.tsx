import { Link } from "react-router-dom";
import CitizenConsentPreview from "@/components/citizen/CitizenConsentPreview";
import { AlertTriangle, ArrowLeft, BookOpen, PhoneCall, ShieldCheck } from "lucide-react";

const guidance = [
  {
    title: "Move away from immediate danger",
    description: "If there is an active fire or another immediate threat, move to a safer place if you can do so without increasing danger. Do not delay to collect belongings.",
    icon: AlertTriangle,
  },
  {
    title: "Use verified site instructions",
    description: "Follow the building's posted evacuation plan, alarms, marked exits, and directions from trained on-site personnel. FireBuddy does not know the exits or hazards in your building.",
    icon: ShieldCheck,
  },
  {
    title: "Contact emergency services",
    description: "For an immediate emergency in India, call 112 from a safe location. FireBuddy does not place calls or notify responders.",
    icon: PhoneCall,
  },
  {
    title: "Wait for official clearance",
    description: "Remain in a safe area and follow instructions from emergency personnel. Do not re-enter an affected building until the responsible authorities say it is safe.",
    icon: BookOpen,
  },
];

export default function CitizenPortal() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-xs font-mono tracking-[0.2em] text-primary">FIREBUDDY · CITIZEN INFORMATION</p>
            <h1 className="mt-1 text-xl font-bold tracking-tight">Public safety information</h1>
          </div>
          <Link to="/" className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Command demo
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <section role="note" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
          <p className="text-sm font-semibold text-amber-200">Information-only portal · Not an emergency reporting service</p>
          <p className="mt-1 text-sm text-muted-foreground">
            This page provides general safety information. It does not accept SOS reports, locate callers, contact emergency services, dispatch responders, or provide building-specific evacuation instructions.
          </p>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          {guidance.map(({ title, description, icon: Icon }) => (
            <article key={title} className="rounded-lg border border-border bg-card p-4">
              <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
            </article>
          ))}
        </section>

        <CitizenConsentPreview />

        <section className="rounded-lg border border-border p-4">
          <h2 className="text-sm font-semibold">About this portal</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            FireBuddy's citizen-facing reporting, status tracking, evidence upload, and notification workflows are not enabled in this build. Do not use this demonstration to report a real incident or wait for a response.
          </p>
        </section>
      </div>
    </main>
  );
}
