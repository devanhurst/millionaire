import { describe, expect, it } from "vitest";
import { playedLadder, safetyNetPending } from "./safetyNets";
import { ladderStats } from "./ladderStats";
import type { GameSnapshot, Question, SafetyNetMode } from "@/types";

const stack = Array.from(
  { length: 15 },
  (_, index) => ({ number: index + 1, value: (index + 1) * 100, safety: [5, 10, 15].includes(index + 1) }) as Question,
);
const source = (safetyNets: SafetyNetMode, chosenSafetyNet: number | null) =>
  ({ questionStack: stack, settings: { safetyNets }, game: { chosenSafetyNet } }) as unknown as GameSnapshot;
const havens = (ladder: Question[]) => ladder.filter((question) => question.safety).map((question) => question.number);

describe("playedLadder", () => {
  it("keeps the stack's safe havens when they are fixed", () => {
    expect(havens(playedLadder(source("fixed", 8)))).toEqual([5, 10, 15]);
    expect(safetyNetPending(source("fixed", null))).toBe(false);
  });

  it("keeps only the first net and the top until the contestant picks", () => {
    expect(havens(playedLadder(source("player-choice", null)))).toEqual([5, 15]);
    expect(safetyNetPending(source("player-choice", null))).toBe(true);
  });

  it("adds the contestant's pick", () => {
    expect(havens(playedLadder(source("player-choice", 8)))).toEqual([5, 8, 15]);
    expect(safetyNetPending(source("player-choice", 8))).toBe(false);
  });

  it("ignores a pick that couldn't be made", () => {
    expect(havens(playedLadder(source("player-choice", 3)))).toEqual([5, 15]);
    expect(havens(playedLadder(source("player-choice", 15)))).toEqual([5, 15]);
  });

  it("guarantees the pick's value after a wrong answer", () => {
    expect(ladderStats(playedLadder(source("player-choice", 8)), 9).guaranteed).toBe(800);
    expect(ladderStats(playedLadder(source("player-choice", null)), 9).guaranteed).toBe(500);
  });
});
