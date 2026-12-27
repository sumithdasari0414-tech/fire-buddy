import type { ReactNode } from 'react';

export type DirectoryPanelState = 'loading' | 'empty' | 'available' | 'stale' | 'error';

export interface AuthorizedDirectoryPanelProps {
  title: string;
  state: DirectoryPanelState;
  children?: ReactNode;
  updatedAt?: string | null;
}

const stateCopy: Record<Exclude<DirectoryPanelState, 'available'>, string> = {
  loading: 'Loading authorized directory data…',
  empty: 'No directory records are available in your authorized scope.',
  stale: 'Directory data may be stale. Verify it through the responsible source before relying on it.',
  error: 'Directory data is unavailable. No cached operational data is being shown.',
};

/** Read-only, state-explicit shell for future authorized station/vehicle directory views. */
export function AuthorizedDirectoryPanel({
  title, state, children, updatedAt,
}: AuthorizedDirectoryPanelProps) {
  return (
    <section aria-labelledby="authorized-directory-title" className="rounded-lg border border-border bg-card p-4">
      <h2 id="authorized-directory-title" className="text-sm font-semibold">{title}</h2>
      {state === 'available' ? (
        <div className="mt-3" aria-live="polite">
          {children}
          {updatedAt ? <p className="mt-3 text-xs text-muted-foreground">Observed at {updatedAt}; this timestamp does not independently verify source freshness.</p> : null}
        </div>
      ) : (
        <p role={state === 'error' ? 'alert' : 'status'} className="mt-3 text-sm text-muted-foreground">
          {stateCopy[state]}
        </p>
      )}
    </section>
  );
}
