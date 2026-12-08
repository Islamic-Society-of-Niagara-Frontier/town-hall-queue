"use client";
import { useEffect, useState } from "react";
import Timer from "@/components/Timer";
import { useServerNow } from "@/hooks/useServerNow";
import type { AdminAction, AdminStateResponse } from "@/lib/api-types";
import { formatClock, remainingMs } from "@/lib/queue/timer";
import { validateDuration } from "@/lib/queue/validation";
import { btnPrimary, btnSecondary } from "./ui";

type Props = {
  data: AdminStateResponse;
  clockOffset: number;
  busy: boolean;
  act: (a: AdminAction) => Promise<boolean>;
};

// F5.5–F5.9 + F6.1
export default function SlotControls({ data, clockOffset, busy, act }: Props) {
  const now = useServerNow(clockOffset, 250);
  const speaking = Boolean(data.speaker) && data.timer.totalMs != null;
  const left = speaking ? remainingMs(data.timer, now) : 0;
  const paused = data.timer.paused;
  const next = data.line[0];

  function start() {
    // §9: starting while a slot still has time left asks first.
    if (speaking && left > 0 && !window.confirm(`End ${data.speaker!.name}'s slot and start the next person?`)) return;
    act({ type: "start" });
  }

  return (
    <section className="rounded-2xl border border-ink/10 bg-surface-raised p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-6">
        <div className="min-w-[12rem] flex-1">
          <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">Now speaking</p>
          <p className="truncate text-3xl font-bold">{data.speaker?.name ?? "—"}</p>
          <p className="mt-1 truncate text-sm text-ink-muted">
            {next ? <>Up next: <span className="font-semibold text-ink">{next.name}</span></> : "No one in line"}
          </p>
        </div>

        <Timer timer={data.timer} durationS={data.durationS} clockOffset={clockOffset}
          className="flex min-w-[13rem] flex-col items-center rounded-2xl border-[6px] px-8 pb-2 pt-4 text-sm" digitsClassName="text-7xl" />

        <div className="flex flex-wrap gap-2">
          <button className={`${btnPrimary} px-5 py-3 text-base`} disabled={busy || !next} onClick={start}
            title={next ? undefined : "The line is empty"}>
            {speaking ? "Start next" : "Start"}
          </button>
          {paused ? (
            <button className={btnSecondary} disabled={busy || !speaking} onClick={() => act({ type: "resume" })}>Resume</button>
          ) : (
            <button className={btnSecondary} disabled={busy || !speaking || left <= 0} onClick={() => act({ type: "pause" })}>Pause</button>
          )}
          <button className={btnSecondary} disabled={busy || !speaking} onClick={() => act({ type: "addTime" })}>+30s</button>
          <button className={btnSecondary} disabled={busy || !speaking} onClick={() => act({ type: "resetTimer" })}>Reset timer</button>
          <button className={btnSecondary} disabled={busy || !speaking} onClick={() => act({ type: "endSlot" })}>End slot</button>
        </div>
      </div>

      <DurationSetting durationS={data.durationS} busy={busy} act={act} />
    </section>
  );
}

function DurationSetting({ durationS, busy, act }: { durationS: number; busy: boolean; act: Props["act"] }) {
  const [min, setMin] = useState(String(Math.floor(durationS / 60)));
  const [sec, setSec] = useState(String(durationS % 60).padStart(2, "0"));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Follow changes saved by another admin.
  useEffect(() => {
    setMin(String(Math.floor(durationS / 60)));
    setSec(String(durationS % 60).padStart(2, "0"));
  }, [durationS]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const v = validateDuration(min, sec);
    if (!v.ok) {
      setError(v.error);
      return;
    }
    setError(null);
    if (await act({ type: "setDuration", minutes: Number(min), seconds: Number(sec) })) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  }

  const field = "w-16 rounded-lg border bg-surface-raised px-2 py-1.5 text-center tabular-nums outline-none focus:ring-2 focus:ring-brand";
  return (
    <form onSubmit={save} noValidate className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink/10 pt-3 text-sm">
      <label htmlFor="dur-min" className="font-medium">Slot length</label>
      <input id="dur-min" aria-label="Minutes" inputMode="numeric" value={min}
        onChange={(e) => { setMin(e.target.value.replace(/\D/g, "").slice(0, 2)); setError(null); }}
        className={`${field} ${error ? "border-danger" : "border-ink/20"}`} />
      <span className="font-bold">:</span>
      <input aria-label="Seconds" inputMode="numeric" value={sec}
        onChange={(e) => { setSec(e.target.value.replace(/\D/g, "").slice(0, 2)); setError(null); }}
        className={`${field} ${error ? "border-danger" : "border-ink/20"}`} />
      <button className={btnSecondary} disabled={busy}>Save</button>
      <span className="text-ink-muted">
        {saved ? "Saved — applies from the next Start." : `Current: ${formatClock(durationS * 1000)} (0:15–30:00)`}
      </span>
      {error && <p role="alert" className="w-full text-danger">{error}</p>}
    </form>
  );
}
