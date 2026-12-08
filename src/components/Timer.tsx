"use client";
import { useEffect, useState } from "react";
import { useServerNow } from "@/hooks/useServerNow";
import { mixRgb, timerView, type RGB } from "@/lib/queue/timer";
import type { TimerState } from "@/lib/queue/types";

/** Read a theme color ("24 54 90") from a CSS variable on :root. */
function cssRgb(name: string, fallback: RGB): RGB {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).map(Number);
  return v.length === 3 && v.every((n) => Number.isFinite(n)) ? (v as RGB) : fallback;
}

type Props = {
  timer: TimerState;
  durationS: number;
  clockOffset: number;
  /** Classes for the tile (size, padding, rounding, layout). */
  className?: string;
  /** Classes for the digits (font size). */
  digitsClassName?: string;
  /** Rendered inside the tile, above the digits (e.g. "Now speaking" + name). */
  children?: React.ReactNode;
  /** Classes for the "Paused" label (font size). */
  pausedClassName?: string;
  /** Rendered inside the tile, below the digits. */
  footer?: React.ReactNode;
  /** Shown instead of the "Paused" slot when time is up (speaker's phone). */
  expiredMessage?: string;
};

/**
 * F1.7 timer tile. The WHOLE tile's background is the timer color:
 * brand navy for the first half of the slot, then a continuous blend to red,
 * full red at 0:00. At ≤ 0:30 a dark overlay flashes on/off once per second.
 * Paused: no flash, "Paused" label. Idle: configured duration on navy.
 * White text stays ≥ 6.5:1 contrast at every point of the blend.
 * Shared by the display, the admin dashboard and the speaker's phone.
 */
export default function TimerTile({
  timer, durationS, clockOffset, className = "", digitsClassName = "", pausedClassName = "", children, footer, expiredMessage,
}: Props) {
  const now = useServerNow(clockOffset);
  const [colors, setColors] = useState<{ brand: RGB; danger: RGB }>({ brand: [24, 54, 90], danger: [180, 35, 24] });
  useEffect(() => {
    setColors({ brand: cssRgb("--brand", [24, 54, 90]), danger: cssRgb("--danger", [180, 35, 24]) });
  }, []);

  const v = timerView(timer, now, durationS);
  const [r, g, b] = mixRgb(colors.brand, colors.danger, v.redRatio);

  return (
    <div
      className={`relative isolate overflow-hidden text-white ${className}`}
      style={{ backgroundColor: `rgb(${r} ${g} ${b})`, transition: "background-color 150ms linear" }}
      data-red-ratio={v.redRatio.toFixed(3)}
      data-flashing={v.flashing}
    >
      {v.flashing && <div aria-hidden className="timer-flash-overlay pointer-events-none absolute inset-0 -z-10 bg-black" />}
      {children}
      <span
        role="timer"
        aria-label={`${v.label} remaining${v.paused ? ", paused" : ""}`}
        className={`block font-bold tabular-nums leading-none ${digitsClassName}`}
      >
        {v.label}
      </span>
      {expiredMessage && v.expired ? (
        <span role="status" className={`mt-2 block font-semibold ${pausedClassName}`}>{expiredMessage}</span>
      ) : (
        <span className={`mt-2 block font-semibold uppercase tracking-widest text-white/85 ${v.paused ? "" : "invisible"} ${pausedClassName}`}>
          Paused
        </span>
      )}
      {footer}
    </div>
  );
}
