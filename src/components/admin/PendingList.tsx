"use client";
import type { AdminEntry } from "@/lib/api-types";
import { btnSecondary, btnSuccess, JoinTime, Panel } from "./ui";

type Props = {
  pending: AdminEntry[];
  now: number;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
};

// F4.1–F4.3
export default function PendingList({ pending, now, onApprove, onReject }: Props) {
  return (
    <Panel title="Pending" badge={pending.length}>
      {pending.length === 0 ? (
        <p className="p-4 text-sm text-ink-muted">No pending requests.</p>
      ) : (
        <ul className="divide-y divide-ink/10">
          {pending.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.name}</p>
                <JoinTime ms={p.joinTime} now={now} />
              </div>
              <button className={btnSuccess} onClick={() => onApprove(p.id)}>Approve</button>
              <button className={btnSecondary} onClick={() => onReject(p.id)}>Reject</button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
