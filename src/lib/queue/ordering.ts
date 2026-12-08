// Ordering rules (requirements §6).

export interface HasJoinTime {
  joinTime: number;
}

/**
 * Rule 3: insert directly before the first person in the CURRENT line order
 * whose join time is later than the newcomer's; otherwise append.
 * Scans current order (not a sort), so manual reorders are respected (rule 5).
 */
export function insertByJoinTime<T extends HasJoinTime>(line: readonly T[], entry: T): T[] {
  const idx = line.findIndex((p) => p.joinTime > entry.joinTime);
  const out = line.slice();
  if (idx === -1) out.push(entry);
  else out.splice(idx, 0, entry);
  return out;
}

/** Move the item with `id` to `toIndex` (clamped). Returns a new array. */
export function moveById<T extends { id: string }>(line: readonly T[], id: string, toIndex: number): T[] {
  const from = line.findIndex((p) => p.id === id);
  if (from === -1) throw new QueueError("not_in_line", "That person is no longer in the line.");
  const out = line.slice();
  const [item] = out.splice(from, 1);
  const to = Math.max(0, Math.min(out.length, Math.floor(toIndex)));
  out.splice(to, 0, item);
  return out;
}

/** Error with a stable code for API responses. */
export class QueueError extends Error {
  constructor(public code: string, message: string, public httpStatus = 409) {
    super(message);
    this.name = "QueueError";
  }
}
