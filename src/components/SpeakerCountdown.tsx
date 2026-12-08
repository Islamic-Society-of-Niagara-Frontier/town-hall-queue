"use client";
import TimerTile from "@/components/Timer";
import type { TimerState } from "@/lib/queue/types";

/** Speaker's phone: same color tile as the display, compact. */
export default function SpeakerCountdown({ timer, durationS, clockOffset }: { timer: TimerState; durationS: number; clockOffset: number }) {
  return (
    <TimerTile
      timer={timer}
      durationS={durationS}
      clockOffset={clockOffset}
      className="mt-6 flex w-full flex-col items-center rounded-2xl border-[6px] px-6 pb-3 pt-6"
      digitsClassName="text-6xl"
      pausedClassName="text-base"
      expiredMessage="Time's up — please wrap up"
    />
  );
}
