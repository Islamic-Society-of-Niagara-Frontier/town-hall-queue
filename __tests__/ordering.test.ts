import { insertByJoinTime, moveById } from "@/lib/queue/ordering";
import { addName, approve, move, pendingOf, reject, remove, start } from "@/lib/queue/reducers";
import { at, inLine, names, pending, run, snap } from "./helpers";

describe("insertByJoinTime", () => {
  const j = (t: number) => ({ joinTime: t });
  it("appends when nobody joined later", () => {
    expect(insertByJoinTime([j(1), j(2)], j(3)).map((x) => x.joinTime)).toEqual([1, 2, 3]);
  });
  it("inserts before the first later joiner in CURRENT order", () => {
    // current order 3,1 (manually reordered); inserting 2 goes before 3
    expect(insertByJoinTime([j(3), j(1)], j(2)).map((x) => x.joinTime)).toEqual([2, 3, 1]);
  });
  it("into an empty line", () => {
    expect(insertByJoinTime([], j(5))).toEqual([j(5)]);
  });
});

describe("§6 acceptance scenarios", () => {
  it("A 7:00, B 7:01, C 7:02 pending; approve C, A, B -> A, B, C", () => {
    const s = run(
      snap([pending("A", "7:00"), pending("B", "7:01"), pending("C", "7:02")]),
      (x) => approve(x, "C"),
      (x) => approve(x, "A"),
      (x) => approve(x, "B"),
    );
    expect(names(s)).toEqual(["A", "B", "C"]);
  });

  it("A, C in line; drag C above A; approve B(7:01) -> B, C, A", () => {
    const s = run(
      snap([inLine("A", "7:00", 1), inLine("C", "7:02", 2), pending("B", "7:01")]),
      (x) => move(x, "C", 0),
      (x) => approve(x, "B"),
    );
    expect(names(s)).toEqual(["B", "C", "A"]);
  });

  it("admin adds D at 7:05 while E (7:03) pending -> D at end; approving E puts E before D", () => {
    const base = snap([inLine("X", "6:50", 1), pending("E", "7:03")], at("7:05"));
    const s1 = run(base, (x) => addName(x, "D", "D"));
    expect(names(s1)).toEqual(["X", "D"]);
    const s2 = run(s1, (x) => approve(x, "E"));
    expect(names(s2)).toEqual(["X", "E", "D"]);
  });
});

describe("pending / line actions", () => {
  it("pending list is sorted oldest first", () => {
    const s = snap([pending("B", "7:01"), pending("A", "7:00")]);
    expect(pendingOf(s.entries).map((e) => e.id)).toEqual(["A", "B"]);
  });

  it("approve moves person out of pending and into the line", () => {
    const s = run(snap([pending("A", "7:00")]), (x) => approve(x, "A"));
    expect(pendingOf(s.entries)).toHaveLength(0);
    expect(names(s)).toEqual(["A"]);
  });

  it("reject removes from pending without touching the line", () => {
    const s = run(snap([inLine("Z", "6:00", 1), pending("A", "7:00")]), (x) => reject(x, "A"));
    expect(pendingOf(s.entries)).toHaveLength(0);
    expect(names(s)).toEqual(["Z"]);
  });

  it("approving someone no longer pending throws (stale)", () => {
    expect(() => approve(snap([]), "ghost")).toThrow(/no longer/);
  });

  it("remove renumbers the rest", () => {
    const s = run(snap([inLine("A", "7:00", 1), inLine("B", "7:01", 2), inLine("C", "7:02", 3)]), (x) => remove(x, "B"));
    expect(names(s)).toEqual(["A", "C"]);
    expect(s.entries.find((e) => e.id === "C")!.position).toBe(2);
  });

  it("addName marks admin-added, validates name", () => {
    const s = run(snap([]), (x) => addName(x, "N1", "  Dana  "));
    expect(s.entries[0]).toMatchObject({ name: "Dana", adminAdded: true, status: "IN_LINE", position: 1 });
    expect(() => addName(snap([]), "N2", "   ")).toThrow();
  });

  it("manual reorder is not re-sorted by later approvals of earlier joiners elsewhere", () => {
    // C dragged to top; approving late joiner Z (7:10) appends at end, C stays first
    const s = run(
      snap([inLine("A", "7:00", 1), inLine("C", "7:02", 2), pending("Z", "7:10")]),
      (x) => move(x, "C", 0),
      (x) => approve(x, "Z"),
    );
    expect(names(s)).toEqual(["C", "A", "Z"]);
  });

  it("moveById clamps out-of-range targets", () => {
    const l = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(moveById(l, "a", 99).map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(moveById(l, "c", -5).map((x) => x.id)).toEqual(["c", "a", "b"]);
  });

  it("Start always takes position 1 of the current order (after reorder)", () => {
    const s = run(
      snap([inLine("A", "7:00", 1), inLine("B", "7:01", 2)]),
      (x) => move(x, "B", 0),
      (x) => start(x),
    );
    expect(s.state.speakerId).toBe("B");
    expect(names(s)).toEqual(["A"]);
  });
});
