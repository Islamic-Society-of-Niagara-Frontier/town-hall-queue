import { applyChange } from "@/lib/queue/apply";
import { lineOf } from "@/lib/queue/reducers";
import { EMPTY_TIMER, type Change, type Entry, type Snapshot } from "@/lib/queue/types";

/** Clock time "7:MM" on a fixed day -> epoch ms. */
export const at = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return Date.UTC(2026, 0, 1, h, m);
};

export function pending(id: string, joined: string): Entry {
  return { id, name: id, status: "PENDING", joinTime: at(joined), position: null, adminAdded: false };
}

export function inLine(id: string, joined: string, position: number): Entry {
  return { id, name: id, status: "IN_LINE", joinTime: at(joined), position, adminAdded: false };
}

export function snap(entries: Entry[], now = at("7:30"), durationS = 120): Snapshot {
  return { entries, now, state: { durationS, speakerId: null, timer: { ...EMPTY_TIMER }, version: 0 } };
}

/** Apply a sequence of reducer calls, returning the final snapshot. */
export function run(s: Snapshot, ...steps: Array<(s: Snapshot) => Change>): Snapshot {
  return steps.reduce((acc, step) => applyChange(acc, step(acc)), s);
}

export const names = (s: Snapshot) => lineOf(s.entries).map((e) => e.name);
