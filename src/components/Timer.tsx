"use client";
import { useServerNow } from "@/hooks/useServerNow";
import { timerView } from "@/lib/queue/timer";
import type { TimerState } from "@/lib/queue/types";

type Props = {
  timer: TimerState;
  durationS: number;
  clockOffset: number;
  /** Classes for the tile (size, padding, rounding, border WIDTH, layout). */
  className?: string;
  /** Classes for the digits (font size). */
  digitsClassName?: string;
  /** Classes for the "Paused" label (font size). */
  pausedClassName?: string;
  /** Rendered inside the tile, above the digits (e.g. "Now speaking" + name). */
  children?: React.ReactNode;
  /** Rendered inside the tile, below the digits. */
  footer?: React.ReactNode;
  /** Shown instead of the "Paused" slot when time is up (speaker's phone). */
  expiredMessage?: string;
};

/**
 * F1.7 timer tile (owner revision): white tile like the others, with a thick
 * border. Navy border + navy digits until 0:30; from 0:30 the border and
 * digits turn red, and the BORDER flashes once per second until the admin acts.
 * Paused: stays red if ≤ 0:30, no flash, "Paused" label.
 * Shared by the display, the admin dashboard and the speaker's phone.
 */
export default function TimerTile({
  timer, durationS, clockOffset, className = "", digitsClassName = "", pausedClassName = "", children, footer, expiredMessage,
}: Props) {
  const now = useServerNow(clockOffset);
  const v = timerView(timer, now, durationS);

  return (
    <div
      // The border uses the tile's text color (currentColor); the blink
      // animates that color, so only the border flashes.
      className={`border-solid border-current bg-surface-raised ${v.warning ? "text-danger" : "text-brand"} ${v.flashing ? "timer-blink" : ""} ${className}`}
      data-warning={v.warning}
      data-flashing={v.flashing}
    >
      {children}
      <span
        role="timer"
        aria-label={`${v.label} remaining${v.paused ? ", paused" : ""}`}
        // Digits set their own color so they stay solid (don't inherit the blink).
        className={`block font-bold tabular-nums leading-none ${v.warning ? "text-danger" : "text-brand"} ${digitsClassName}`}
      >
        {v.label}
      </span>
      {expiredMessage && v.expired ? (
        <span role="status" className={`mt-2 block font-semibold text-danger ${pausedClassName}`}>{expiredMessage}</span>
      ) : (
        <span className={`mt-2 block font-semibold uppercase tracking-widest text-ink-muted ${v.paused ? "" : "invisible"} ${pausedClassName}`}>
          Paused
        </span>
      )}
      {footer}
    </div>
  );
}
