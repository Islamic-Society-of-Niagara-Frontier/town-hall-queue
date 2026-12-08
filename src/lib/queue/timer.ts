import { EMPTY_TIMER, type TimerState } from "./types";

export const FLASH_THRESHOLD_MS = 30_000;
export const ADD_TIME_MS = 30_000;

export interface TimerView {
  /** True while a slot exists (someone is speaking). */
  active: boolean;
  remainingMs: number;
  /** "M:SS" — never negative. */
  label: string;
  /** 0 = normal brand color, 1 = full red. */
  redRatio: number;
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

/**
 * Color rule (F1.7): normal for the first half of the slot, then a continuous
 * blend to full red, reaching 1 exactly at 0:00. Measured against the
 * CURRENT total (so Add time can move it back toward normal — F5.9).
 */
export function redRatio(remaining: number, total: number): number {
  if (total <= 0) return 1;
  const half = total / 2;
  if (remaining >= half) return 0;
  return Math.min(1, Math.max(0, 1 - remaining / half));
}

/** Everything a timer component needs to render. `durationS` is the idle display. */
export function timerView(t: TimerState, now: number, durationS: number): TimerView {
  if (t.totalMs == null) {
    const ms = durationS * 1000;
    return { active: false, remainingMs: ms, label: formatClock(ms), redRatio: 0, flashing: false, paused: false, expired: false };
  }
  const rem = remainingMs(t, now);
  const expired = rem <= 0;
  return {
    active: true,
    remainingMs: rem,
    label: formatClock(rem),
    redRatio: redRatio(rem, t.totalMs),
    // Flash at ≤ 0:30 (incl. 0:00 — §9 default) but never while paused.
    flashing: !t.paused && rem <= FLASH_THRESHOLD_MS,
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

// ---------- Color helper ----------

export type RGB = [number, number, number];

const toLinear = (c: number) => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const toSrgb = (l: number) => {
  const x = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, x)) * 255);
};

/**
 * Blend two sRGB colors in linear light. Mixing navy -> red this way gives a
 * rich wine-red midpoint instead of the muddy plum a naive RGB average makes.
 */
export function mixRgb(from: RGB, to: RGB, ratio: number): RGB {
  const r = Math.min(1, Math.max(0, ratio));
  return [0, 1, 2].map((i) => toSrgb(toLinear(from[i]) + (toLinear(to[i]) - toLinear(from[i])) * r)) as RGB;
}
