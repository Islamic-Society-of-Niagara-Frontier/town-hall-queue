// Map raw DB rows (snake_case, ISO timestamps) to domain types.
import type { AppState, Entry, TimerState } from "./queue/types";

export interface EntryRow {
  id: string;
  name: string;
  status: Entry["status"];
  join_time: string;
  position: number | null;
  admin_added: boolean;
}

export interface StateRow {
  duration_s: number;
  speaker_id: string | null;
  slot_base_ms: number | null;
  slot_total_ms: number | null;
  timer_anchor_at: string | null;
  timer_anchor_remaining_ms: number | null;
  timer_paused: boolean;
  version: number;
}

const ms = (iso: string | null) => (iso == null ? null : Date.parse(iso));

export function toEntry(r: EntryRow): Entry {
  return { id: r.id, name: r.name, status: r.status, joinTime: ms(r.join_time)!, position: r.position, adminAdded: r.admin_added };
}

export function toTimer(r: StateRow): TimerState {
  return {
    baseMs: r.slot_base_ms,
    totalMs: r.slot_total_ms,
    anchorAt: ms(r.timer_anchor_at),
    anchorRemainingMs: r.timer_anchor_remaining_ms,
    paused: r.timer_paused,
  };
}

export function toState(r: StateRow): AppState {
  return { durationS: r.duration_s, speakerId: r.speaker_id, timer: toTimer(r), version: Number(r.version) };
}
