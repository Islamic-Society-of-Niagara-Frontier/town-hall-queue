"use client";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import ReconnectingPill from "@/components/ReconnectingPill";
import Timer from "@/components/Timer";
import { usePublicState } from "@/hooks/usePublicState";

const MAX_ROWS = 10;

// F1: big-screen display. View-only — no admin controls or links.
export default function DisplayClient() {
  const { state, offline, clockOffset } = usePublicState();
  const [joinUrl, setJoinUrl] = useState<string | null>(null);

  // F1.2: derived from the deployed origin, never hard-coded.
  useEffect(() => setJoinUrl(`${window.location.origin}/join`), []);

  const line = state?.line ?? [];
  const shown = line.slice(0, MAX_ROWS);
  const more = line.length - shown.length;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[1fr_1.15fr_1.15fr] gap-[2.5vh] p-[2.5vh]">
      <ReconnectingPill show={offline} />

      {/* Left: QR + instructions */}
      <section className="flex min-h-0 flex-col items-center justify-center gap-[3vh] rounded-3xl bg-surface-raised p-[3vh] shadow-sm">
        <div className="aspect-square w-[min(100%,40vh)] rounded-2xl bg-white p-[1.5vh]">
          {joinUrl && <QRCodeSVG value={joinUrl} size={512} level="M" style={{ width: "100%", height: "100%" }} />}
        </div>
        <ol className="w-full space-y-[1.2vh] text-[max(20px,2.6vh)] font-medium">
          {["Scan the QR code with your phone camera", "Enter your name and tap Join the Line", "Keep the page open to see your place"].map(
            (step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex h-[1.6em] w-[1.6em] shrink-0 items-center justify-center rounded-full bg-brand text-[0.8em] font-bold text-brand-fg">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ),
          )}
        </ol>
      </section>

      {/* Center: timer tile — thick border + digits turn red and flash at ≤ 0:30 */}
      {state ? (
        <Timer
          timer={state.timer}
          durationS={state.durationS}
          clockOffset={clockOffset.current}
          className="flex min-h-0 flex-col items-center justify-center rounded-3xl border-[max(8px,1vh)] p-[3vh] text-center shadow-sm"
          pausedClassName="text-[max(20px,2.4vh)]"
          digitsClassName="mt-[4vh] text-[max(120px,17vh)]"
          footer={
            !state.speaker && line[0] ? (
              <p className="mt-[1vh] text-[max(24px,3vh)] text-ink-muted">
                Up next: <span className="font-semibold text-ink">{line[0].name}</span>
              </p>
            ) : null
          }
        >
          <p className="text-[max(18px,2.2vh)] font-semibold uppercase tracking-widest text-ink-muted">Now speaking</p>
          <p className="mt-[1vh] line-clamp-2 break-words text-[max(36px,5.5vh)] font-bold leading-tight text-ink">
            {state.speaker?.name ?? "—"}
          </p>
        </Timer>
      ) : (
        <section className="rounded-3xl border-[max(8px,1vh)] border-brand bg-surface-raised shadow-sm" />
      )}

      {/* Right: total + live line */}
      <section className="flex min-h-0 flex-col overflow-hidden rounded-3xl bg-surface-raised p-[3vh] shadow-sm">
        <h2 className="mb-[1.5vh] text-[max(28px,4vh)] font-bold">
          <span className="text-accent">{line.length}</span> in line
        </h2>
        {line.length === 0 ? (
          <p className="text-[max(28px,3.4vh)] text-ink-muted">No one in line yet. Scan the QR code to join!</p>
        ) : (
          // 11 equal rows (10 names + "+N more") sized to the space available,
          // so the list never overflows or pushes the page at any resolution.
          <ol className="grid min-h-0 flex-1 grid-rows-[repeat(11,minmax(0,1fr))] gap-[0.6vh]">
            {shown.map((p, i) => (
              <li key={p.id} className="flex min-h-0 items-center gap-[1.5vh] rounded-xl px-[1vh] odd:bg-surface">
                <span className="w-[2.2ch] shrink-0 text-right text-[max(28px,3.6vh)] font-bold tabular-nums text-ink-muted">{i + 1}</span>
                <span className="truncate text-[max(28px,3.6vh)] font-medium">{p.name}</span>
              </li>
            ))}
            {more > 0 && <li className="flex min-h-0 items-center px-[1vh] text-[max(24px,3vh)] font-semibold text-ink-muted">+{more} more</li>}
          </ol>
        )}
      </section>
    </div>
  );
}
