// Shared domain types. Times are epoch milliseconds (server/DB clock).

export type EntryStatus =
  | "PENDING"
  | "IN_LINE"
  | "SPEAKING"
  | "DONE"
  | "REJECTED"
  | "REMOVED"
  | "LEFT"
  | "CLEARED"; // ended by "Clear all"

export const ACTIVE_STATUSES: EntryStatus[] = ["PENDING", "IN_LINE", "SPEAKING"];

export interface Entry {
  id: string;
  name: string;
  status: EntryStatus;
  joinTime: number;
  position: number | null;
  adminAdded: boolean;
}

export interface TimerState {
  /** Original slot length (before Add time). Null = no active slot. */
  baseMs: number | null;
  /** Slot length including any added time — red/flash rules use this. */
  totalMs: number | null;
  /** When the countdown last (re)started running. */
  anchorAt: number | null;
  /** Remaining ms at anchorAt (or the frozen value while paused). */
  anchorRemainingMs: number | null;
  paused: boolean;
}

export interface AppState {
  durationS: number;
  speakerId: string | null;
  timer: TimerState;
  version: number;
}

/** Everything a reducer needs: active entries, state, and the server clock. */
export interface Snapshot {
  entries: Entry[];
  state: AppState;
  now: number;
}

/** A row to write. Unknown ids are inserted (admin "Add a name"). */
export interface EntryWrite {
  id: string;
  status: EntryStatus;
  position: number | null;
  name?: string;
  joinTime?: number;
  adminAdded?: boolean;
}

/** Fields of app_state to set; omitted keys are left unchanged. */
export type StateWrite = Partial<{
  durationS: number;
  speakerId: string | null;
  timer: TimerState;
}>;

export interface Change {
  entries: EntryWrite[];
  state: StateWrite | null;
}

export const EMPTY_TIMER: TimerState = {
  baseMs: null,
  totalMs: null,
  anchorAt: null,
  anchorRemainingMs: null,
  paused: false,
};
