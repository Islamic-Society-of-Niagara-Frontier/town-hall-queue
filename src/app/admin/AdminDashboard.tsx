"use client";
import { useEffect, useState } from "react";
import LinePanel from "@/components/admin/LinePanel";
import PendingList from "@/components/admin/PendingList";
import { btnDanger, btnSecondary } from "@/components/admin/ui";
import Header from "@/components/Header";
import ReconnectingPill from "@/components/ReconnectingPill";
import { useAdminState } from "@/hooks/useAdminState";
import type { AdminEntry } from "@/lib/api-types";

export default function AdminDashboard() {
  const { data, offline, error, setError, act, clockOffset } = useAdminState();

  // Re-render every 15s so "3 min ago" labels stay fresh.
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(id);
  }, []);
  const now = Date.now() + clockOffset.current;

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => null);
    window.location.href = "/";
  }

  const approve = (id: string) =>
    act({ type: "approve", id }, (d) => ({ ...d, pending: d.pending.filter((p) => p.id !== id) }));
  const reject = (id: string) =>
    act({ type: "reject", id }, (d) => ({ ...d, pending: d.pending.filter((p) => p.id !== id) }));
  const add = (name: string) => act({ type: "add", name });
  const remove = (e: AdminEntry) => {
    if (!window.confirm(`Remove ${e.name} from the line?`)) return;
    act({ type: "remove", id: e.id }, (d) => ({ ...d, line: d.line.filter((x) => x.id !== e.id) }));
  };
  const move = (id: string, toIndex: number, newLine: AdminEntry[]) =>
    act({ type: "move", id, toIndex }, (d) => ({ ...d, line: newLine }));
  const clearAll = () => {
    if (!window.confirm("Clear the line, the pending list, and the current speaker? This can't be undone.")) return;
    act({ type: "clearAll" }, (d) => ({ ...d, pending: [], line: [], speaker: null }));
  };

  return (
    <main className="flex min-h-screen flex-col">
      <Header right={<button className={btnSecondary} onClick={logout}>Logout</button>} />
      <ReconnectingPill show={offline} />

      {error && (
        <div role="alert" className="mx-4 mt-3 flex items-center gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-sm text-danger">
          {error}
          <button className="ml-auto font-semibold" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {!data ? (
        <p className="p-6 text-ink-muted">Loading…</p>
      ) : (
        <div className="flex flex-1 flex-col gap-4 p-4">
          {/* Now Speaking + timer controls arrive in Phase 5 */}
          <section className="rounded-2xl border border-ink/10 bg-surface-raised px-4 py-3 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Now speaking</p>
            <p className="text-2xl font-bold">{data.speaker?.name ?? "—"}</p>
          </section>

          <div className="grid flex-1 gap-4 lg:grid-cols-2">
            <PendingList pending={data.pending} now={now} onApprove={approve} onReject={reject} />
            <LinePanel line={data.line} now={now} onAdd={add} onRemove={remove} onMove={move} />
          </div>

          <div className="flex justify-end">
            <button className={btnDanger} onClick={clearAll}>Clear all</button>
          </div>
        </div>
      )}
    </main>
  );
}
