import { describe, expect, it } from "vitest";
import { ladderStats } from "./ladderStats";
import type { Question } from "@/types";

const values = [100, 200, 300, 500, 1000, 2000, 4000];
const stack = values.map(
  (value, index) => ({ number: index + 1, value, safety: value === 1000 }) as Question,
);

describe("ladderStats", () => {
  it("starts with nothing banked or at risk", () => {
    expect(ladderStats(stack, 0)).toEqual({
      questionsAway: 7,
      banked: 0,
      playingFor: 100,
      guaranteed: 0,
      atRisk: 0,
    });
  });

  it("keeps the last safe haven passed", () => {
    expect(ladderStats(stack, 6)).toEqual({
      questionsAway: 1,
      banked: 2000,
      playingFor: 4000,
      guaranteed: 1000,
      atRisk: 1000,
    });
  });

  it("has nothing left to play for at the top", () => {
    expect(ladderStats(stack, 7).playingFor).toBeUndefined();
  });
});
