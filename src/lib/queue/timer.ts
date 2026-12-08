import { EMPTY_TIMER, type TimerState } from "./types";

export const FLASH_THRESHOLD_MS = 30_000;
export const ADD_TIME_MS = 30_000;

export interface TimerView {
  /** True while a slot exists (someone is speaking). */
  active: boolean;
  remainingMs: number;
  /** "M:SS" — never negative. */
  label: string;
  /** ≤ 0:30 left in an active slot: tile border + digits turn red. */
  warning: boolean;
  /** Warning and not paused: border + digits flash once per second. */
  flashing: boolean;
  paused: boolean;
  expired: boolean;
}

/** Remaining ms of the slot at `now` (server clock). Never negative. */
export function remainingMs(t: TimerState, now: number): number {
  if (t.anchorRemainingMs == null) return 0;
  if (t.paused || t.anchorAt == null) return Math.max(0, t.anchorRemainingMs);
  return Math.max(0, t.anchorRemainingMs - (now - t.anchorAt));
}

/** Countdown label. Rounds UP so "0:00" only appears when time is truly up. */
export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Everything a timer component needs to render. `durationS` is the idle display. */
export function timerView(t: TimerState, now: number, durationS: number): TimerView {
  if (t.totalMs == null) {
    const ms = durationS * 1000;
    return { active: false, remainingMs: ms, label: formatClock(ms), warning: false, flashing: false, paused: false, expired: false };
  }
  const rem = remainingMs(t, now);
  const expired = rem <= 0;
  // F1.7 (owner revision): navy until 0:30, then red; flashes until the admin
  // acts (incl. at 0:00, §9), but never while paused.
  const warning = rem <= FLASH_THRESHOLD_MS;
  return {
    active: true,
    remainingMs: rem,
    label: formatClock(rem),
    warning,
    flashing: warning && !t.paused,
    paused: t.paused,
    expired,
  };
}

// ---------- Timer transitions (pure; `now` is the server clock) ----------

export function startTimer(durationS: number, now: number): TimerState {
  const ms = durationS * 1000;
  return { baseMs: ms, totalMs: ms, anchorAt: now, anchorRemainingMs: ms, paused: false };
}

export function pauseTimer(t: TimerState, now: number): TimerState {
  if (t.paused) return t;
  return { ...t, anchorAt: now, anchorRemainingMs: remainingMs(t, now), paused: true };
}

export function resumeTimer(t: TimerState, now: number): TimerState {
  if (!t.paused) return t;
  return { ...t, anchorAt: now, paused: false };
}

/** F5.8: back to the slot's original length; stays paused if paused (§9). */
export function resetTimer(t: TimerState, now: number): TimerState {
  const base = t.baseMs ?? t.totalMs ?? 0;
  return { ...t, totalMs: base, anchorAt: now, anchorRemainingMs: base };
}

/** F5.9: +30s to remaining and to the total. At 0:00 this restarts from 0:30. */
export function addTime(t: TimerState, now: number, addMs = ADD_TIME_MS): TimerState {
  const rem = remainingMs(t, now);
  return {
    ...t,
    totalMs: (t.totalMs ?? 0) + addMs,
    anchorAt: now,
    anchorRemainingMs: rem + addMs,
  };
}

export function clearTimer(): TimerState {
  return { ...EMPTY_TIMER };
}
