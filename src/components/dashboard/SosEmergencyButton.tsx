import { useRef, useState } from 'react';
import { Siren, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { submitCitizenSos, type SosCategory } from '@/integrations/firebase/incidentIntake';

/**
 * Citizen SOS report intake. Success confirms backend persistence only; it does
 * not contact emergency services, dispatch responders, or guarantee a response.
 */
export function SosEmergencyButton() {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<SosCategory>('fire');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef<string | null>(null);

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    requestIdRef.current ??= crypto.randomUUID();
    try {
      const result = await submitCitizenSos({
        requestId: requestIdRef.current,
        category,
        description: description.trim() || undefined,
      });
      requestIdRef.current = null;
      setOpen(false);
      setDescription('');
      toast.success(result.replayed ? 'SOS report already received.' : 'SOS report saved—not dispatched.', {
        description: `Incident ID: ${result.incidentId}. Backend persistence confirmed; no responder was contacted.`,
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'SOS could not be submitted.';
      setError(message);
      toast.error('SOS was not confirmed.', { description: message });
    } finally {
      setSubmitting(false);
    }
  };

  const retryLocked = requestIdRef.current !== null;

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className="gap-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
      >
        <Siren className="h-4 w-4" aria-hidden="true" />
        SOS REPORT
      </Button>
      <Dialog open={open} onOpenChange={(next) => { if (!submitting) setOpen(next); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Siren className="h-5 w-5 text-destructive" />
              Submit emergency report
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              This submits an incident report to FireBuddy when intake is enabled. It does not contact emergency services, dispatch responders, or guarantee a response. For an immediate emergency in India, call 112.
            </p>
            <label className="block text-sm font-medium">
              Emergency category
              <select
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2"
                value={category}
                onChange={(event) => setCategory(event.target.value as SosCategory)}
                disabled={submitting || retryLocked}
              >
                <option value="fire">Fire</option>
                <option value="smoke">Smoke</option>
                <option value="medical">Medical</option>
                <option value="hazard">Hazard</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="block text-sm font-medium">
              Description (optional)
              <textarea
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2"
                rows={3}
                maxLength={500}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={submitting || retryLocked}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              Location permission is required. If location is denied or unavailable, no incident is created.
              A street address is not currently resolved; coordinates and reported accuracy are stored.
            </p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={submitting} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="button" disabled={submitting} onClick={submit}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {submitting ? 'Submitting…' : retryLocked ? 'Retry same report' : 'Submit report'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
