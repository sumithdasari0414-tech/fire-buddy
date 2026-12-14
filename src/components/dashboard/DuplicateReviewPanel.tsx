import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ClipboardCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { getMyStaffContext } from '@/integrations/firebase/staffContext';
import type { PublicStaffContext } from '@/integrations/firebase/staffContextContract';
import {
  createDuplicateCandidate,
  listPendingDuplicateCandidates,
  reviewDuplicateCandidate,
  type DuplicateCandidate,
  type DuplicateReviewDecision,
} from '@/integrations/firebase/duplicateReview';
import { isFirebaseConfigured } from '@/integrations/firebase/client';

const decisions: { value: DuplicateReviewDecision; label: string }[] = [
  { value: 'confirmed-duplicate', label: 'Confirm candidate' },
  { value: 'distinct-incidents', label: 'Mark distinct' },
  { value: 'deferred', label: 'Defer review' },
];

export function DuplicateReviewPanel() {
  const [staff, setStaff] = useState<PublicStaffContext | null>(null);
  const [candidates, setCandidates] = useState<DuplicateCandidate[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [firstId, setFirstId] = useState('');
  const [secondId, setSecondId] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('Checking trusted staff access…');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listPendingDuplicateCandidates(25);
      setCandidates(result);
      setMessage(result.length ? '' : 'No pending duplicate candidates in your authorised scope.');
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : 'unavailable';
      setError(code === 'failed-precondition'
        ? 'The duplicate-review feature is disabled on this backend.'
        : code === 'backend_not_configured'
          ? 'Trusted backend is not configured in this environment.'
          : 'The authorised review queue is unavailable. No local or synthetic records are shown as live.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!isFirebaseConfigured) {
      setMessage('Backend is not configured. This panel is inactive in demo mode.');
      return () => { active = false; };
    }
    getMyStaffContext().then((context) => {
      if (!active) return;
      setStaff(context);
      if (context.role !== 'dispatcher' && context.role !== 'admin') {
        setMessage('Dispatcher or administrator membership is required.');
        return;
      }
      void refresh();
    }).catch(() => {
      if (active) setMessage('Verified staff access could not be established.');
    });
    return () => { active = false; };
  }, [refresh]);

  const createCandidate = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await createDuplicateCandidate(firstId.trim(), secondId.trim());
      setFirstId('');
      setSecondId('');
      setMessage(`Candidate ${result.candidateId} was created for human review.`);
      await refresh();
    } catch {
      setError('Candidate could not be created. Check both incident IDs and your authorised scope.');
    } finally {
      setLoading(false);
    }
  };

  const review = async (candidate: DuplicateCandidate, decision: DuplicateReviewDecision) => {
    setLoading(true);
    setError(null);
    try {
      await reviewDuplicateCandidate(candidate.candidateId, decision, reasons[candidate.candidateId] ?? '');
      setReasons((current) => ({ ...current, [candidate.candidateId]: '' }));
      setMessage('Human review decision recorded. Neither incident was changed.');
      await refresh();
    } catch {
      setError('Review was not recorded. The candidate may have been reviewed already or your permission may have changed.');
    } finally {
      setLoading(false);
    }
  };

  const canReview = staff?.role === 'dispatcher' || staff?.role === 'admin';
  return (
    <div className="h-full overflow-y-auto">
      <header className="border-b border-border p-4">
        <div className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-primary" /><h1 className="text-lg font-bold">DUPLICATE INCIDENT REVIEW</h1></div>
        <p className="mt-1 text-xs text-muted-foreground">Advisory matching and reasoned human review. No automatic incident merge, closure or dispatch.</p>
      </header>
      <div className="space-y-4 p-4">
        <div role="note" className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <p>Review metadata is limited to incident IDs, category and time difference. Do not treat a candidate as proof that two reports describe the same event.</p>
        </div>
        <section aria-busy={loading} className="rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4" /> Authorised queue</h2>
            <button type="button" onClick={() => void refresh()} disabled={loading || !canReview} className="inline-flex items-center gap-2 rounded border border-border px-3 py-2 text-xs disabled:opacity-50"><RefreshCw className="h-3 w-3" /> Refresh</button>
          </div>
          {staff && <p className="mt-2 text-[10px] text-muted-foreground">Signed-in role: {staff.role}. Organisation and station scope are resolved by the trusted backend.</p>}
          {message && <p role="status" aria-live="polite" className="mt-3 text-xs text-muted-foreground">{message}</p>}
          {error && <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>}
          {canReview && candidates.map((candidate) => (
            <article key={candidate.candidateId} className="mt-3 rounded-md border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold">{candidate.candidateId}</span><span className="text-[10px] font-mono text-warning">PENDING REVIEW</span></div>
              <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div><dt className="text-muted-foreground">First report</dt><dd className="break-all">{candidate.firstIncidentId}</dd></div>
                <div><dt className="text-muted-foreground">Second report</dt><dd className="break-all">{candidate.secondIncidentId}</dd></div>
                <div><dt className="text-muted-foreground">Category</dt><dd>{candidate.category}</dd></div>
                <div><dt className="text-muted-foreground">Time difference</dt><dd>{candidate.timeDifferenceMinutes} minutes</dd></div>
              </dl>
              <label className="mt-3 block text-[10px] font-mono uppercase text-muted-foreground" htmlFor={`reason-${candidate.candidateId}`}>Review reason (minimum 8 characters)</label>
              <textarea id={`reason-${candidate.candidateId}`} value={reasons[candidate.candidateId] ?? ''} onChange={(event) => setReasons((current) => ({ ...current, [candidate.candidateId]: event.target.value }))} maxLength={500} rows={2} className="mt-1 w-full rounded border border-input bg-background p-2 text-xs" />
              <div className="mt-2 flex flex-wrap gap-2">{decisions.map((decision) => <button key={decision.value} type="button" disabled={loading || (reasons[candidate.candidateId] ?? '').trim().length < 8} onClick={() => void review(candidate, decision.value)} className="rounded border border-border px-2 py-1.5 text-[10px] hover:bg-secondary disabled:opacity-40">{decision.label}</button>)}</div>
            </article>
          ))}
        </section>
        {canReview && (
          <section className="rounded-lg border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">Create a review candidate</h2>
            <p className="mt-1 text-xs text-muted-foreground">Enter two existing trusted incident IDs. The backend checks that both records are in your authorised scope and meet the advisory matching rules.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="text-xs">First incident ID<input value={firstId} onChange={(event) => setFirstId(event.target.value)} maxLength={128} className="mt-1 w-full rounded border border-input bg-background p-2" /></label>
              <label className="text-xs">Second incident ID<input value={secondId} onChange={(event) => setSecondId(event.target.value)} maxLength={128} className="mt-1 w-full rounded border border-input bg-background p-2" /></label>
            </div>
            <button type="button" disabled={loading || !firstId.trim() || !secondId.trim() || firstId.trim() === secondId.trim()} onClick={() => void createCandidate()} className="mt-3 rounded bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-40">Create candidate for review</button>
          </section>
        )}
      </div>
    </div>
  );
}
