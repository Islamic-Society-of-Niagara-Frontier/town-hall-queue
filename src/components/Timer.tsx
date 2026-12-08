"use client";
import { useEffect, useState } from "react";
import { useServerNow } from "@/hooks/useServerNow";
import { mixRgb, timerView, type RGB } from "@/lib/queue/timer";
import type { TimerState } from "@/lib/queue/types";

/** Read a theme color ("37 99 235") from a CSS variable on :root. */
function cssRgb(name: string, fallback: RGB): RGB {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).map(Number);
  return v.length === 3 && v.every((n) => Number.isFinite(n)) ? (v as RGB) : fallback;
}

type Props = {
  timer: TimerState;
  durationS: number;
  clockOffset: number;
  /** Tailwind classes for the digits' size. */
  className?: string;
};

/**
 * F1.7 timer: brand color for the first half, smooth blend to red over the
 * second half, flashing at ≤ 0:30, "Paused" label while paused.
 * Shared by the display page and the admin dashboard.
 */
export default function Timer({ timer, durationS, clockOffset, className = "" }: Props) {
  const now = useServerNow(clockOffset);
  const [colors, setColors] = useState<{ brand: RGB; danger: RGB }>({ brand: [37, 99, 235], danger: [220, 38, 38] });
  useEffect(() => {
    setColors({ brand: cssRgb("--brand", [37, 99, 235]), danger: cssRgb("--danger", [220, 38, 38]) });
  }, []);

  const v = timerView(timer, now, durationS);
  const [r, g, b] = mixRgb(colors.brand, colors.danger, v.redRatio);

  return (
    <div className="flex flex-col items-center">
      <span
        role="timer"
        aria-label={`${v.label} remaining${v.paused ? ", paused" : ""}`}
        className={`font-bold tabular-nums leading-none ${v.flashing ? "timer-flash" : ""} ${className}`}
        style={{ color: `rgb(${r} ${g} ${b})` }}
      >
        {v.label}
      </span>
      <span className={`mt-2 text-[max(20px,2.4vh)] font-semibold uppercase tracking-widest text-ink-muted ${v.paused ? "" : "invisible"}`}>
        Paused
      </span>
    </div>
  );
}
