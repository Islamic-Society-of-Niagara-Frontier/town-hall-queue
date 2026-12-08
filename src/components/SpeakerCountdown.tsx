"use client";
import { useEffect, useState } from "react";
import { timerView } from "@/lib/queue/timer";
import type { TimerState } from "@/lib/queue/types";

/** Small countdown for the speaker's phone, synced to the server clock. */
export default function SpeakerCountdown({ timer, durationS, clockOffset }: { timer: TimerState; durationS: number; clockOffset: number }) {
  const [now, setNow] = useState(() => Date.now() + clockOffset);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() + clockOffset), 250);
    return () => clearInterval(id);
  }, [clockOffset]);

  const v = timerView(timer, now, durationS);
  if (v.expired) return <p className="mt-4 text-2xl font-semibold text-danger">Time&apos;s up — please wrap up</p>;
  return (
    <p className="mt-4 text-5xl font-bold tabular-nums">
      {v.label}
      {v.paused && <span className="ml-3 align-middle text-lg font-medium text-ink-muted">Paused</span>}
    </p>
  );
}
