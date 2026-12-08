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

export interface AdminEntry {
  id: string;
  name: string;
  joinTime: number;
  adminAdded: boolean;
}

export interface AdminStateResponse {
  serverNow: number;
  version: number;
  durationS: number;
  timer: TimerState;
  speaker: AdminEntry | null;
  /** Oldest join first. */
  pending: AdminEntry[];
  /** Queue order; index 0 is next. */
  line: AdminEntry[];
}

export type AdminAction =
  | { type: "approve"; id: string }
  | { type: "reject"; id: string }
  | { type: "add"; name: string }
  | { type: "remove"; id: string }
  | { type: "move"; id: string; toIndex: number }
  | { type: "start" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "endSlot" }
  | { type: "resetTimer" }
  | { type: "addTime" }
  | { type: "setDuration"; minutes: number; seconds: number }
  | { type: "clearAll" };

/**
 * What the display (and everyone) may see. Never contains pending people.
 * Broadcast on the public Realtime channel after every change.
 */
export interface PublicState {
  serverNow: number;
  version: number;
  durationS: number;
  timer: TimerState;
  speaker: { id: string; name: string } | null;
  /** Queue order; index 0 is next. */
  line: { id: string; name: string }[];
}

export const REALTIME_CHANNEL = "queue";
export const REALTIME_EVENT = "state";
