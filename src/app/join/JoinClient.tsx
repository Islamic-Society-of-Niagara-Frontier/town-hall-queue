"use client";
import { useEffect, useState } from "react";
import ReconnectingPill from "@/components/ReconnectingPill";
import SpeakerCountdown from "@/components/SpeakerCountdown";
import { useMyEntry } from "@/hooks/useMyEntry";
import { deviceFetch, getLastName, setLastName } from "@/lib/device-client";
import { ordinal } from "@/lib/queue/ordinal";
import { ACTIVE_STATUSES } from "@/lib/queue/types";
import { MAX_NAME_LENGTH, validateName } from "@/lib/queue/validation";

const btn = "w-full rounded-xl px-5 py-4 text-lg font-semibold transition disabled:opacity-50";
const primary = `${btn} bg-brand text-brand-fg active:bg-brand/90`;
const secondary = `${btn} border border-ink/20 bg-surface-raised text-ink active:bg-ink/5`;

export default function JoinClient() {
  const { me, offline, refresh, clockOffset } = useMyEntry();
  /** Set when the user taps a "join again" button on a terminal screen. */
  const [wantsForm, setWantsForm] = useState(false);

  if (!me) {
    return <Centered><p className="text-ink-muted">Loading…</p></Centered>;
  }

  const entry = me.entry;
  const active = entry && ACTIVE_STATUSES.includes(entry.status);
  const showForm = !entry || entry.status === "LEFT" || (!active && wantsForm);

  return (
    <>
      <ReconnectingPill show={offline} />
      {showForm ? (
        <JoinForm
          onJoined={async () => {
            setWantsForm(false);
            await refresh();
          }}
        />
      ) : (
        <StatusScreen
          me={me}
          clockOffset={clockOffset.current}
          onRejoin={() => setWantsForm(true)}
          onLeft={refresh}
        />
      )}
    </>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex max-w-md flex-col items-center px-6 py-12 text-center">{children}</div>;
}

// ---------------- Join form (F2.1) ----------------

function JoinForm({ onJoined }: { onJoined: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill with the last name used on this device (rejoin / after leaving).
  useEffect(() => setName(getLastName()), []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validateName(name);
    if (!v.ok) {
      setError(v.error);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await deviceFetch("/api/join", { method: "POST", body: JSON.stringify({ name: v.value }) });
      if (res.ok || res.status === 409) {
        // 409 = this device already has an active entry; just show its status.
        setLastName(v.value);
        await onJoined();
        return;
      }
      const body = await res.json().catch(() => null);
      setError(body?.message ?? "Couldn't join. Please try again.");
    } catch {
      setError("No connection. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto flex max-w-md flex-col gap-4 px-6 py-10">
      <h2 className="text-2xl font-bold">Join the speaking line</h2>
      <label htmlFor="name" className="text-base font-medium">Your name</label>
      <input
        id="name"
        name="name"
        autoComplete="name"
        autoCapitalize="words"
        maxLength={MAX_NAME_LENGTH}
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          if (error) setError(null);
        }}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "name-error" : undefined}
        className={`rounded-xl border bg-surface-raised px-4 py-4 text-lg outline-none placeholder:text-ink-muted/80 focus:ring-2 focus:ring-brand ${error ? "border-danger" : "border-ink/20"}`}
        placeholder="e.g. Sam Lee"
      />
      {error && <p id="name-error" className="-mt-2 text-sm text-danger">{error}</p>}
      <button type="submit" disabled={submitting} className={primary}>
        {submitting ? "Joining…" : "Join the Line"}
      </button>
    </form>
  );
}

// ---------------- Status screens (F2.3) ----------------

function StatusScreen({
  me,
  clockOffset,
  onRejoin,
  onLeft,
}: {
  me: NonNullable<ReturnType<typeof useMyEntry>["me"]>;
  clockOffset: number;
  onRejoin: () => void;
  onLeft: () => Promise<void>;
}) {
  const entry = me.entry!;
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    if (!window.confirm("Leave the line? You'll lose your spot.")) return;
    setLeaving(true);
    try {
      await deviceFetch("/api/leave", { method: "POST" });
      await onLeft();
    } finally {
      setLeaving(false);
    }
  }

  const name = <p className="mt-2 text-lg text-ink-muted">{entry.name}</p>;

  switch (entry.status) {
    case "PENDING":
      return (
        <Centered>
          <Spinner />
          <h2 className="mt-6 text-2xl font-bold">Waiting for approval…</h2>
          {name}
          <Actions><button className={secondary} disabled={leaving} onClick={leave}>Leave</button></Actions>
        </Centered>
      );
    case "IN_LINE":
      return (
        <Centered>
          {entry.rank === 1 ? (
            <h2 className="text-4xl font-bold text-brand">You&apos;re next!</h2>
          ) : (
            <h2 className="text-3xl font-bold">
              You are <span className="text-accent">{ordinal(entry.rank ?? 0)}</span> in line
            </h2>
          )}
          {name}
          <p className="mt-6 text-sm text-ink-muted">Keep this page open — it updates automatically.</p>
          <Actions><button className={secondary} disabled={leaving} onClick={leave}>Leave the Line</button></Actions>
        </Centered>
      );
    case "SPEAKING":
      return (
        <Centered>
          <h2 className="text-4xl font-bold text-brand">It&apos;s your turn!</h2>
          {name}
          {me.timer && me.durationS != null && <SpeakerCountdown timer={me.timer} durationS={me.durationS} clockOffset={clockOffset} />}
        </Centered>
      );
    case "DONE":
      return <Terminal title="Thanks for speaking!" button="Join the Line Again" onClick={onRejoin} />;
    case "REJECTED":
      return <Terminal title="Your request wasn't approved." button="Try Again" onClick={onRejoin} />;
    case "REMOVED":
      return <Terminal title="You've been removed from the line." button="Join the Line Again" onClick={onRejoin} />;
    case "CLEARED":
      return <Terminal title="The line was reset." button="Join the Line" onClick={onRejoin} />;
    default:
      return null; // LEFT is handled by showing the form
  }
}

function Terminal({ title, button, onClick }: { title: string; button: string; onClick: () => void }) {
  return (
    <Centered>
      <h2 className="text-2xl font-bold">{title}</h2>
      <Actions><button className={primary} onClick={onClick}>{button}</button></Actions>
    </Centered>
  );
}

function Actions({ children }: { children: React.ReactNode }) {
  return <div className="mt-10 w-full">{children}</div>;
}

function Spinner() {
  return <div aria-hidden className="h-10 w-10 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />;
}
