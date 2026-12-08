// Admin actions as pure functions: Snapshot in -> Change out.
// API routes load a Snapshot, call one of these, and commit the Change
// atomically (with a version check) via the `commit_admin_change` SQL function.

import { insertByJoinTime, moveById, QueueError } from "./ordering";
import { addTime as addTimeT, clearTimer, pauseTimer, remainingMs, resetTimer as resetTimerT, resumeTimer, startTimer } from "./timer";
import type { Change, Entry, EntryWrite, Snapshot } from "./types";
import { MAX_DURATION_S, MIN_DURATION_S, validateName } from "./validation";

// ---------- helpers ----------

/** Current line in queue order. */
export function lineOf(entries: readonly Entry[]): Entry[] {
  return entries
    .filter((e) => e.status === "IN_LINE")
    .sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity) || a.joinTime - b.joinTime);
}

/** Pending list, oldest join first (§6 rule 1). */
export function pendingOf(entries: readonly Entry[]): Entry[] {
  return entries.filter((e) => e.status === "PENDING").sort((a, b) => a.joinTime - b.joinTime);
}

export function speakerOf(s: Snapshot): Entry | null {
  return s.entries.find((e) => e.status === "SPEAKING") ?? null;
}

/** Write positions 1..n for a line, only for rows whose position/status changed. */
function renumber(line: readonly Entry[]): EntryWrite[] {
  return line
    .map((e, i) => ({ e, pos: i + 1 }))
    .filter(({ e, pos }) => e.status !== "IN_LINE" || e.position !== pos)
    .map(({ e, pos }) => ({ id: e.id, status: "IN_LINE" as const, position: pos }));
}

function find(s: Snapshot, id: string, status: Entry["status"], what: string): Entry {
  const e = s.entries.find((x) => x.id === id);
  if (!e || e.status !== status) throw new QueueError("stale", `${what} is no longer available — the page will refresh.`);
  return e;
}

// ---------- pending (F4) ----------

/** F4.2: approve -> insert into the line by join time. */
export function approve(s: Snapshot, id: string): Change {
  const e = find(s, id, "PENDING", "That request");
  const line = insertByJoinTime(lineOf(s.entries), e);
  return { entries: renumber(line), state: null };
}

/** F4.3 */
export function reject(s: Snapshot, id: string): Change {
  find(s, id, "PENDING", "That request");
  return { entries: [{ id, status: "REJECTED", position: null }], state: null };
}

// ---------- line (F5) ----------

/** F5.2: admin adds a name; goes straight into the line with join time = now. */
export function addName(s: Snapshot, newId: string, rawName: string): Change {
  const v = validateName(rawName);
  if (!v.ok) throw new QueueError("invalid_name", v.error, 400);
  const entry: Entry = { id: newId, name: v.value, status: "PENDING", joinTime: s.now, position: null, adminAdded: true };
  const line = insertByJoinTime(lineOf(s.entries), entry);
  const writes = renumber(line).map((w) =>
    w.id === newId ? { ...w, name: v.value, joinTime: s.now, adminAdded: true } : w,
  );
  return { entries: writes, state: null };
}

/** F5.3 */
export function remove(s: Snapshot, id: string): Change {
  find(s, id, "IN_LINE", "That person");
  const rest = lineOf(s.entries).filter((e) => e.id !== id);
  return { entries: [{ id, status: "REMOVED", position: null }, ...renumber(rest)], state: null };
}

/** F5.4: drag-and-drop. `toIndex` is 0-based in the current line. */
export function move(s: Snapshot, id: string, toIndex: number): Change {
  const line = moveById(lineOf(s.entries), id, toIndex);
  return { entries: renumber(line), state: null };
}

// ---------- slot / timer (F5.5–F5.9) ----------

/** F5.5: previous speaker -> DONE; #1 -> SPEAKING; timer starts at configured duration. */
export function start(s: Snapshot): Change {
  const line = lineOf(s.entries);
  if (line.length === 0) throw new QueueError("line_empty", "There's no one in line.");
  const [next, ...rest] = line;
  const writes: EntryWrite[] = [];
  const prev = speakerOf(s);
  if (prev) writes.push({ id: prev.id, status: "DONE", position: null });
  writes.push({ id: next.id, status: "SPEAKING", position: null });
  writes.push(...renumber(rest));
  return {
    entries: writes,
    state: { speakerId: next.id, timer: startTimer(s.state.durationS, s.now) },
  };
}

function requireSpeaker(s: Snapshot): Entry {
  const sp = speakerOf(s);
  if (!sp || s.state.timer.totalMs == null) throw new QueueError("no_speaker", "No one is speaking.");
  return sp;
}

/** F5.7 */
export function endSlot(s: Snapshot): Change {
  const sp = requireSpeaker(s);
  return { entries: [{ id: sp.id, status: "DONE", position: null }], state: { speakerId: null, timer: clearTimer() } };
}

/** F5.6: only with time remaining. */
export function pause(s: Snapshot): Change {
  requireSpeaker(s);
  const t = s.state.timer;
  if (t.paused) throw new QueueError("already_paused", "The timer is already paused.");
  if (remainingMs(t, s.now) <= 0) throw new QueueError("expired", "Time is already up.");
  return { entries: [], state: { timer: pauseTimer(t, s.now) } };
}

export function resume(s: Snapshot): Change {
  requireSpeaker(s);
  if (!s.state.timer.paused) throw new QueueError("not_paused", "The timer isn't paused.");
  return { entries: [], state: { timer: resumeTimer(s.state.timer, s.now) } };
}

/** F5.8 */
export function resetTimer(s: Snapshot): Change {
  requireSpeaker(s);
  return { entries: [], state: { timer: resetTimerT(s.state.timer, s.now) } };
}

/** F5.9 */
export function addTime(s: Snapshot): Change {
  requireSpeaker(s);
  return { entries: [], state: { timer: addTimeT(s.state.timer, s.now) } };
}

// ---------- settings (F6) ----------

/** F6.1: applies from the next Start; the running slot is untouched. */
export function setDuration(_s: Snapshot, seconds: number): Change {
  if (!Number.isInteger(seconds) || seconds < MIN_DURATION_S || seconds > MAX_DURATION_S) {
    throw new QueueError("invalid_duration", "Duration must be between 0:15 and 30:00.", 400);
  }
  return { entries: [], state: { durationS: seconds } };
}
