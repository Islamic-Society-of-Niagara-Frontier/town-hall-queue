import {
  addTime, formatClock, pauseTimer, remainingMs, resetTimer, resumeTimer, startTimer, timerView,
} from "@/lib/queue/timer";
import { EMPTY_TIMER } from "@/lib/queue/types";
import * as R from "@/lib/queue/reducers";
import { inLine, run, snap } from "./helpers";

const T0 = 1_000_000;
const sec = (s: number) => s * 1000;
/** View of a slot of `slotS` seconds at `elapsedS` seconds in. */
const viewAt = (slotS: number, elapsedS: number) => timerView(startTimer(slotS, T0), T0 + sec(elapsedS), slotS);

describe("formatClock", () => {
  it("formats M:SS, rounding up, never negative", () => {
    expect(formatClock(sec(120))).toBe("2:00");
    expect(formatClock(sec(119.2))).toBe("2:00");
    expect(formatClock(sec(59))).toBe("0:59");
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(-5000)).toBe("0:00");
    expect(formatClock(sec(1800))).toBe("30:00");
  });
});

describe("red warning (F1.7, owner revision: red at 0:30, no fade)", () => {
  it("2:00 slot: normal until 0:31, red from 0:30 to 0:00", () => {
    expect(viewAt(120, 0).warning).toBe(false);
    expect(viewAt(120, 60).warning).toBe(false); // halfway: no change any more
    expect(viewAt(120, 89.9).warning).toBe(false); // 0:31 shown
    expect(viewAt(120, 90).warning).toBe(true); // 0:30 shown
    expect(viewAt(120, 120).warning).toBe(true);
  });

  it("slot ≤ 30s is red from the start", () => {
    expect(viewAt(30, 0).warning).toBe(true);
    expect(viewAt(31, 0).warning).toBe(false);
  });

  it("stays red while paused at ≤ 0:30 (but stops flashing)", () => {
    const t = pauseTimer(startTimer(120, T0), T0 + sec(100));
    expect(timerView(t, T0 + sec(200), 120)).toMatchObject({ warning: true, flashing: false, paused: true });
  });
});

describe("flashing (F1.7)", () => {
  it("begins at 0:30 and not before", () => {
    expect(viewAt(120, 89.9).flashing).toBe(false); // 0:30.1 left -> label 0:31
    expect(viewAt(120, 89.9).label).toBe("0:31");
    expect(viewAt(120, 90).flashing).toBe(true);
    expect(viewAt(120, 90).label).toBe("0:30");
  });
  it("slot ≤ 30s flashes from the start", () => {
    expect(viewAt(30, 0).flashing).toBe(true);
    expect(viewAt(15, 0).flashing).toBe(true);
  });
  it("keeps flashing at 0:00, full red, expired, never negative", () => {
    const v = viewAt(120, 500);
    expect(v).toMatchObject({ label: "0:00", remainingMs: 0, warning: true, flashing: true, expired: true });
  });
  it("never flashes while paused", () => {
    const t = pauseTimer(startTimer(120, T0), T0 + sec(100));
    expect(timerView(t, T0 + sec(200), 120)).toMatchObject({ flashing: false, paused: true, label: "0:20" });
  });
});

describe("idle timer", () => {
  it("shows configured duration in normal color", () => {
    expect(timerView({ ...EMPTY_TIMER }, T0, 150)).toMatchObject({ active: false, label: "2:30", warning: false, flashing: false });
  });
});

describe("pause / resume (F5.6)", () => {
  it("remaining time is identical before pausing and after resuming", () => {
    const t1 = startTimer(120, T0);
    const before = remainingMs(t1, T0 + sec(40));
    const paused = pauseTimer(t1, T0 + sec(40));
    const resumed = resumeTimer(paused, T0 + sec(400)); // long pause
    expect(remainingMs(resumed, T0 + sec(400))).toBe(before);
    expect(remainingMs(resumed, T0 + sec(410))).toBe(before - sec(10));
  });
});

describe("reset (F5.8)", () => {
  it("returns to the original length, start-of-slot color (navy, no flash)", () => {
    const t = resetTimer(addTime(startTimer(120, T0), T0 + sec(100)), T0 + sec(110));
    expect(timerView(t, T0 + sec(110), 120)).toMatchObject({ label: "2:00", warning: false, flashing: false });
  });
  it("while paused, stays paused at full duration", () => {
    const t = resetTimer(pauseTimer(startTimer(120, T0), T0 + sec(50)), T0 + sec(60));
    expect(timerView(t, T0 + sec(999), 120)).toMatchObject({ label: "2:00", paused: true });
  });
});

describe("add time (F5.9)", () => {
  it("at 0:00 restarts the countdown from 0:30", () => {
    const now = T0 + sec(200);
    const t = addTime(startTimer(120, T0), now);
    expect(timerView(t, now, 120).label).toBe("0:30");
    expect(timerView(t, now + sec(10), 120).label).toBe("0:20");
  });
  it("adding time can take the timer back out of the red", () => {
    const t0 = startTimer(120, T0);
    const now = T0 + sec(100); // 0:20 left -> red
    expect(timerView(t0, now, 120).warning).toBe(true);
    const after = timerView(addTime(t0, now), now, 120); // 0:50 left -> navy
    expect(after).toMatchObject({ label: "0:50", warning: false, flashing: false });
  });
});

describe("slot reducers (F5.5, F5.7)", () => {
  const base = () => snap([inLine("A", "7:00", 1), inLine("B", "7:01", 2), inLine("C", "7:02", 3)]);

  it("Start: #1 speaks, line moves up, timer at configured duration", () => {
    const s = run(base(), R.start);
    expect(s.state.speakerId).toBe("A");
    expect(s.entries.find((e) => e.id === "B")!.position).toBe(1);
    expect(timerView(s.state.timer, s.now, 120).label).toBe("2:00");
  });

  it("Start while someone speaks: previous becomes DONE", () => {
    const s = run(base(), R.start, R.start);
    expect(s.state.speakerId).toBe("B");
    expect(s.entries.find((e) => e.id === "A")).toBeUndefined(); // DONE (terminal) dropped
  });

  it("Start on empty line throws", () => {
    expect(() => R.start(snap([]))).toThrow(/no one/i);
  });

  it("End slot: speaker DONE, timer cleared, next person not started", () => {
    const s = run(base(), R.start, R.endSlot);
    expect(s.state.speakerId).toBeNull();
    expect(s.state.timer.totalMs).toBeNull();
    expect(s.entries.filter((e) => e.status === "IN_LINE")).toHaveLength(2);
  });

  it("timer controls require an active slot", () => {
    for (const fn of [R.endSlot, R.pause, R.resume, R.resetTimer, R.addTime]) {
      expect(() => fn(base())).toThrow(/no one is speaking/i);
    }
  });

  it("Pause is refused at 0:00; Add time allowed at 0:00", () => {
    const s = run(base(), R.start);
    const later = { ...s, now: s.now + sec(500) };
    expect(() => R.pause(later)).toThrow(/time is already up/i);
    expect(() => R.addTime(later)).not.toThrow();
  });

  it("duration change does not affect the running slot", () => {
    const s = run(base(), R.start, (x) => R.setDuration(x, 300));
    expect(s.state.durationS).toBe(300);
    expect(s.state.timer.totalMs).toBe(sec(120));
    expect(() => R.setDuration(s, 10)).toThrow();
  });
});
