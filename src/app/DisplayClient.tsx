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

  // Layout: ≥1024px (lg) = fixed 3-column big-screen layout, no scrolling,
  // sizes scale with viewport height. Below that (phones, small tablets) the
  // tiles stack in one scrolling column at natural size: timer, line, QR.
  return (
    <div className="flex flex-col gap-4 p-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[1fr_1.15fr_1.15fr] lg:gap-[2.5vh] lg:p-[2.5vh]">
      <ReconnectingPill show={offline} />

      {/* Left: QR + instructions */}
      <section className="order-3 flex flex-col items-center justify-center gap-5 rounded-3xl bg-surface-raised p-6 shadow-sm lg:order-none lg:min-h-0 lg:gap-[3vh] lg:p-[3vh]">
        <div className="aspect-square w-56 rounded-2xl bg-white p-2 lg:w-[min(100%,40vh)] lg:p-[1.5vh]">
          {joinUrl && <QRCodeSVG value={joinUrl} size={512} level="M" style={{ width: "100%", height: "100%" }} />}
        </div>
        <ol className="w-full space-y-2 text-lg font-medium lg:space-y-[1.2vh] lg:text-[max(20px,2.6vh)]">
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

      {/* Center: timer tile — thick border + digits turn red, border flashes at ≤ 0:30 */}
      {state ? (
        <Timer
          timer={state.timer}
          durationS={state.durationS}
          clockOffset={clockOffset.current}
          className="order-1 flex flex-col items-center justify-center rounded-3xl border-8 p-6 text-center shadow-sm lg:order-none lg:min-h-0 lg:border-[max(8px,1vh)] lg:p-[3vh]"
          pausedClassName="text-base lg:text-[max(20px,2.4vh)]"
          digitsClassName="mt-4 text-[88px] lg:mt-[4vh] lg:text-[max(120px,17vh)]"
          footer={
            !state.speaker && line[0] ? (
              <p className="mt-1 text-xl text-ink-muted lg:mt-[1vh] lg:text-[max(24px,3vh)]">
                Up next: <span className="font-semibold text-ink">{line[0].name}</span>
              </p>
            ) : null
          }
        >
          <p className="text-sm font-semibold uppercase tracking-widest text-ink-muted lg:text-[max(18px,2.2vh)]">Now speaking</p>
          <p className="mt-1 line-clamp-2 break-words text-3xl font-bold leading-tight text-ink lg:mt-[1vh] lg:text-[max(36px,5.5vh)]">
            {state.speaker?.name ?? "—"}
          </p>
        </Timer>
      ) : (
        <section className="order-1 min-h-[16rem] rounded-3xl border-8 border-brand bg-surface-raised shadow-sm lg:order-none lg:min-h-0 lg:border-[max(8px,1vh)]" />
      )}

      {/* Right: total + live line */}
      <section className="order-2 flex flex-col rounded-3xl bg-surface-raised p-6 shadow-sm lg:order-none lg:min-h-0 lg:overflow-hidden lg:p-[3vh]">
        <h2 className="mb-3 text-2xl font-bold lg:mb-[1.5vh] lg:text-[max(28px,4vh)]">
          <span className="text-accent">{line.length}</span> in line
        </h2>
        {line.length === 0 ? (
          <p className="text-xl text-ink-muted lg:text-[max(28px,3.4vh)]">No one in line yet. Scan the QR code to join!</p>
        ) : (
          // Big screen: 11 equal rows (10 names + "+N more") sized to the space
          // available, so the list never overflows or pushes the page.
          // Small screens: a normal list; the page scrolls.
          <ol className="flex flex-col gap-1 lg:grid lg:min-h-0 lg:flex-1 lg:grid-rows-[repeat(11,minmax(0,1fr))] lg:gap-[0.6vh]">
            {shown.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 rounded-xl px-2 py-2 odd:bg-surface lg:min-h-0 lg:gap-[1.5vh] lg:px-[1vh] lg:py-0">
                <span className="w-[2.2ch] shrink-0 text-right text-xl font-bold tabular-nums text-ink-muted lg:text-[max(28px,3.6vh)]">{i + 1}</span>
                <span className="truncate text-xl font-medium lg:text-[max(28px,3.6vh)]">{p.name}</span>
              </li>
            ))}
            {more > 0 && (
              <li className="flex items-center px-2 py-2 text-lg font-semibold text-ink-muted lg:min-h-0 lg:px-[1vh] lg:py-0 lg:text-[max(24px,3vh)]">
                +{more} more
              </li>
            )}
          </ol>
        )}
      </section>
    </div>
  );
}
