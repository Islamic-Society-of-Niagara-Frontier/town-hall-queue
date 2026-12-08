export const MAX_NAME_LENGTH = 40;
export const MIN_DURATION_S = 15;
export const MAX_DURATION_S = 30 * 60;

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** F2.1 / F5.2: required, trimmed, max 40 characters. */
export function validateName(raw: unknown): Result<string> {
  if (typeof raw !== "string") return { ok: false, error: "Please enter your name." };
  const value = raw.trim();
  if (value.length === 0) return { ok: false, error: "Please enter your name." };
  if ([...value].length > MAX_NAME_LENGTH) {
    return { ok: false, error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.` };
  }
  return { ok: true, value };
}

/** F6.1: minutes + seconds, allowed 0:15 – 30:00. Returns total seconds. */
export function validateDuration(minutes: unknown, seconds: unknown): Result<number> {
  const m = Number(minutes);
  const s = Number(seconds);
  if (!Number.isInteger(m) || !Number.isInteger(s) || m < 0 || s < 0 || s > 59) {
    return { ok: false, error: "Enter whole minutes and seconds (0–59)." };
  }
  const total = m * 60 + s;
  if (total < MIN_DURATION_S || total > MAX_DURATION_S) {
    return { ok: false, error: "Duration must be between 0:15 and 30:00." };
  }
  return { ok: true, value: total };
}
