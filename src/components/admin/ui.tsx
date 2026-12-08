// Small shared admin UI bits.
export const btn = "rounded-lg px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";
export const btnPrimary = `${btn} bg-brand text-brand-fg hover:bg-brand/90`;
export const btnSecondary = `${btn} border border-ink/20 bg-surface-raised hover:bg-ink/5`;
export const btnDanger = `${btn} border border-danger/40 text-danger hover:bg-danger/10`;
export const btnSuccess = `${btn} bg-success text-white hover:bg-success/90`;

export function Panel({ title, badge, children, actions }: { title: string; badge?: number; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="flex min-h-0 flex-col rounded-2xl border border-ink/10 bg-surface-raised shadow-sm">
      <div className="flex items-center gap-2 border-b border-ink/10 px-4 py-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {badge !== undefined && (
          <span aria-label={`${badge} ${title.toLowerCase()}`} className="rounded-full bg-brand-soft px-2.5 py-0.5 text-sm font-semibold text-brand">
            {badge}
          </span>
        )}
        {actions && <div className="ml-auto">{actions}</div>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </section>
  );
}

/** "7:42 PM · 3 min ago" */
export function JoinTime({ ms, now }: { ms: number; now: number }) {
  const clock = new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const mins = Math.max(0, Math.floor((now - ms) / 60000));
  const rel = mins < 1 ? "just now" : mins < 60 ? `${mins} min ago` : `${Math.floor(mins / 60)} h ago`;
  return (
    <span className="text-xs text-ink-muted">
      {clock} · {rel}
    </span>
  );
}
