import { ordinal } from "@/lib/queue/ordinal";

describe("ordinal", () => {
  it.each([
    [1, "1st"], [2, "2nd"], [3, "3rd"], [4, "4th"], [10, "10th"],
    [11, "11th"], [12, "12th"], [13, "13th"], [14, "14th"],
    [21, "21st"], [22, "22nd"], [23, "23rd"], [100, "100th"],
    [101, "101st"], [111, "111th"], [112, "112th"], [113, "113th"],
  ])("%i -> %s", (n, expected) => {
    expect(ordinal(n)).toBe(expected);
  });

  it("is correct for every number 1–100", () => {
    for (let n = 1; n <= 100; n++) {
      const teen = n % 100 >= 11 && n % 100 <= 13;
      const suffix = teen ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
      expect(ordinal(n)).toBe(`${n}${suffix}`);
    }
  });
});
