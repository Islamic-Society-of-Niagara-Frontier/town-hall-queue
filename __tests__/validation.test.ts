import { validateDuration, validateName } from "@/lib/queue/validation";

describe("validateName (F2.1)", () => {
  it("trims leading/trailing spaces", () => {
    expect(validateName("  Sam Lee  ")).toEqual({ ok: true, value: "Sam Lee" });
  });
  it.each(["", "   ", "\t\n", undefined, null, 42])("rejects %p", (v) => {
    expect(validateName(v).ok).toBe(false);
  });
  it("allows exactly 40 characters, rejects 41", () => {
    expect(validateName("a".repeat(40)).ok).toBe(true);
    expect(validateName("a".repeat(41)).ok).toBe(false);
  });
  it("counts emoji as single characters", () => {
    expect(validateName("😀".repeat(40)).ok).toBe(true);
  });
});

describe("validateDuration (F6.1)", () => {
  it("accepts 0:15 and 30:00", () => {
    expect(validateDuration(0, 15)).toEqual({ ok: true, value: 15 });
    expect(validateDuration(30, 0)).toEqual({ ok: true, value: 1800 });
  });
  it("rejects 0:14 and 30:01", () => {
    expect(validateDuration(0, 14).ok).toBe(false);
    expect(validateDuration(30, 1).ok).toBe(false);
  });
  it("rejects bad input", () => {
    expect(validateDuration(1, 60).ok).toBe(false);
    expect(validateDuration(-1, 30).ok).toBe(false);
    expect(validateDuration("x", 0).ok).toBe(false);
    expect(validateDuration(1.5, 0).ok).toBe(false);
  });
  it("accepts numeric strings from form fields", () => {
    expect(validateDuration("2", "30")).toEqual({ ok: true, value: 150 });
  });
});
