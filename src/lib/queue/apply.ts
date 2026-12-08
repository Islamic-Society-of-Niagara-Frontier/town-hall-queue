import type { Change, Entry, Snapshot } from "./types";
import { ACTIVE_STATUSES } from "./types";

/**
 * Apply a Change to a Snapshot in memory — mirrors what commit_admin_change
 * does in SQL. Used by tests (and available for optimistic UI updates).
 * Entries that become terminal are dropped, since a Snapshot holds active ones only.
 */
export function applyChange(s: Snapshot, c: Change): Snapshot {
  const byId = new Map<string, Entry>(s.entries.map((e) => [e.id, e]));
  for (const w of c.entries) {
    const prev = byId.get(w.id);
    byId.set(
      w.id,
      prev
        ? { ...prev, status: w.status, position: w.position }
        : { id: w.id, name: w.name ?? "", status: w.status, position: w.position, joinTime: w.joinTime ?? s.now, adminAdded: w.adminAdded ?? false },
    );
  }
  const entries = [...byId.values()].filter((e) => ACTIVE_STATUSES.includes(e.status));
  const st = c.state ?? {};
  return {
    now: s.now,
    entries,
    state: {
      durationS: st.durationS ?? s.state.durationS,
      speakerId: "speakerId" in st ? st.speakerId ?? null : s.state.speakerId,
      timer: st.timer ?? s.state.timer,
      version: s.state.version + 1,
    },
  };
}
