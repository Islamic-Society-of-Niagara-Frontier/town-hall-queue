// Shapes returned by the public API (shared by server routes and client pages).
import type { EntryStatus, TimerState } from "./queue/types";

export interface MyEntry {
  id: string;
  name: string;
  status: EntryStatus;
  /** 1-based place in line while IN_LINE. */
  rank: number | null;
}

export interface MeResponse {
  entry: MyEntry | null;
  /** Server clock (ms) — used to sync the speaker's timer. */
  serverNow: number;
  /** Present only while this device is SPEAKING. */
  timer?: TimerState;
  durationS?: number;
}

export interface ApiError {
  error: string;
  message: string;
}
