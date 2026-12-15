import { describe, expect, it } from "vitest";
import { boardLayout, formatTime, isCorrectOrder, outcome, rankedStandings, standings } from "./fastestFinger";
import { fastestFingerFromCsv, fastestFingerToCsv, parseOrderText } from "./loadCsv";
import { SAMPLE_FASTEST_FINGER_QUESTIONS } from "./fastestFinger";

const players = [
  { id: "a", name: "ANN" },
  { id: "b", name: "BEN" },
  { id: "c", name: "CAL" },
  { id: "d", name: "DEE" },
];

describe("Fastest Finger results", () => {
  it("needs every answer in place", () => {
    expect(isCorrectOrder(["B", "D", "A", "C"], ["B", "D", "A", "C"])).toBe(true);
    expect(isCorrectOrder(["B", "D", "C", "A"], ["B", "D", "A", "C"])).toBe(false);
    expect(isCorrectOrder(["B", "D", "A"], ["B", "D", "A", "C"])).toBe(false);
  });

  it("finds the fastest correct answer, in seat order", () => {
    const rows = standings(
      players,
      {
        a: { answer: ["B", "D", "A", "C"], ms: 6800 },
        b: { answer: ["B", "D", "C", "A"], ms: 3000 },
        d: { answer: ["B", "D", "A", "C"], ms: 5460 },
      },
      ["B", "D", "A", "C"],
    );
    expect(rows.map((row) => [row.name, row.correct, row.ms])).toEqual([
      ["ANN", true, 6800],
      ["BEN", false, 3000],
      ["CAL", false, null],
      ["DEE", true, 5460],
    ]);
    expect(outcome(rows)).toEqual({ kind: "winner", id: "d", ms: 5460 });
  });

  it("calls a tie to the hundredth of a second, and nobody when none are right", () => {
    const order = ["A", "B", "C", "D"] as const;
    const tied = standings(players, { a: { answer: [...order], ms: 5461 }, b: { answer: [...order], ms: 5458 } }, [...order]);
    expect(outcome(tied)).toEqual({ kind: "tie", ids: ["a", "b"], ms: 5458 });
    expect(outcome(standings(players, {}, [...order]))).toEqual({ kind: "nobody" });
  });

  it("shows times to the hundredth", () => {
    expect(formatTime(5460)).toBe("5.46");
    expect(formatTime(12_005)).toBe("12.01");
  });

  it("lays out ten names a column", () => {
    expect(boardLayout(10)).toEqual({ columns: 1, rows: 10 });
    expect(boardLayout(11)).toEqual({ columns: 2, rows: 6 });
    expect(boardLayout(45)).toEqual({ columns: 3, rows: 15 });
  });
});

describe("Fastest Finger CSV", () => {
  it("round-trips the questions", () => {
    const csv = fastestFingerToCsv(SAMPLE_FASTEST_FINGER_QUESTIONS);
    expect(fastestFingerFromCsv(csv)).toEqual(SAMPLE_FASTEST_FINGER_QUESTIONS);
  });

  it("reads an order with or without separators, and rejects a bad one", () => {
    expect(parseOrderText("d, b, a, c")).toEqual(["D", "B", "A", "C"]);
    expect(parseOrderText("DBA")).toBeNull();
    expect(parseOrderText("DBAA")).toBeNull();
    const bad = "Question,Answer A,Answer B,Answer C,Answer D,Correct Order\nQ,1,2,3,4,ABCE\n";
    expect(() => fastestFingerFromCsv(bad)).toThrow(/Row 2: Correct Order/);
  });
});

describe("Fastest Finger ranking", () => {
  it("lists correct answerers first by speed, then wrong, then unanswered", () => {
    const order = ["B", "D", "A", "C"] as const;
    const rows = standings(
      players,
      {
        a: { answer: ["B", "D", "A", "C"], ms: 6800 },
        b: { answer: ["A", "B", "C", "D"], ms: 3000 },
        c: { answer: ["B", "D", "A", "C"], ms: 5200 },
      },
      order,
    );
    expect(rankedStandings(rows).map((row) => row.id)).toEqual(["c", "a", "b", "d"]);
  });
});
