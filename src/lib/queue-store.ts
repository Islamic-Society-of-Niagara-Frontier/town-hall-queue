import "server-only";
import { toEntry, toState, type EntryRow, type StateRow } from "./db-map";
import { QueueError } from "./queue/ordering";
import type { Change, Snapshot } from "./queue/types";
import { supabaseServer } from "./supabase-server";

/** Load all active entries + app state + DB clock. */
export async function loadSnapshot(): Promise<Snapshot> {
  const { data, error } = await supabaseServer().rpc("get_state");
  if (error) throw error;
  return {
    now: Number(data.now),
    state: toState(data.state as StateRow),
    entries: (data.entries as EntryRow[]).map(toEntry),
  };
}

function toDbChange(c: Change) {
  const entries = c.entries.map((w) => ({
    id: w.id,
    status: w.status,
    position: w.position,
    ...(w.name !== undefined ? { name: w.name } : {}),
    ...(w.joinTime !== undefined ? { join_time: new Date(w.joinTime).toISOString() } : {}),
    ...(w.adminAdded !== undefined ? { admin_added: w.adminAdded } : {}),
  }));
  let state: Record<string, unknown> | null = null;
  if (c.state) {
    state = {};
    if (c.state.durationS !== undefined) state.duration_s = c.state.durationS;
    if (c.state.speakerId !== undefined) state.speaker_id = c.state.speakerId;
    if (c.state.timer) {
      const t = c.state.timer;
      Object.assign(state, {
        slot_base_ms: t.baseMs,
        slot_total_ms: t.totalMs,
        timer_anchor_at: t.anchorAt,
        timer_anchor_remaining_ms: t.anchorRemainingMs == null ? null : Math.round(t.anchorRemainingMs),
        timer_paused: t.paused,
      });
    }
  }
  return { entries, state };
}

const isStale = (e: { message?: string } | null) => Boolean(e?.message?.includes("stale_version"));

/**
 * Run an admin action: load -> pure reducer -> atomic commit with version check.
 * Retries when someone else committed in between (last write wins, F5.4).
 */
export async function runAdminAction(action: (s: Snapshot) => Change, attempts = 5): Promise<void> {
  for (let i = 0; i < attempts; i++) {
    const snap = await loadSnapshot();
    const change = action(snap); // may throw QueueError
    const { entries, state } = toDbChange(change);
    const { error } = await supabaseServer().rpc("commit_admin_change", {
      p_expected_version: snap.state.version,
      p_entries: entries,
      p_state: state,
    });
    if (!error) return;
    if (!isStale(error)) throw error;
  }
  throw new QueueError("busy", "The queue is busy — please try again.", 503);
}

export async function clearAll(): Promise<void> {
  const { error } = await supabaseServer().rpc("clear_all");
  if (error) throw error;
}
