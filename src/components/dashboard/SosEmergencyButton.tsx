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
}  // CONFIRM SOS — only show success after the trusted backend confirms persistence.
  const handleConfirm = useCallback(async () => {
    if (submitting) return;
    clearTimer();
    setSubmitting(true);
    setStatus('submitting');
    const requestId = requestIdRef.current ?? crypto.randomUUID();
    requestIdRef.current = requestId;
    try {
      const result = await submitCitizenSos({
        requestId,
        category,
        description: description.trim() || undefined,
      });
      requestIdRef.current = null;
      setStatus('confirmed');
      setDialogOpen(false);
      toast.success(result.replayed ? 'SOS already received.' : 'SOS incident saved.', {
        description: `Incident ID: ${result.incidentId}. Command centre persistence confirmed.`,
      });
      window.setTimeout(() => {
        setStatus('idle');
        setCountdown(COUNTDOWN_FROM);
        setDescription('');
      }, 3000);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'SOS could not be saved.';
      setStatus('idle');
      setDialogOpen(false);
      toast.error('SOS was not confirmed.', { description: message });
    } finally {
      setSubmitting(false);
    }
  }, [clearTimer, submitting, category, description]);


