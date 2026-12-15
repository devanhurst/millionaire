import { describe, expect, it } from "vitest";
import { tallyVotes, voteShares } from "./actions";

describe("vote tallying", () => {
  it("counts one ballot per voter and converts to shares", () => {
    const counts = tallyVotes({ v1: "B", v2: "B", v3: "A" });
    expect(counts).toEqual({ A: 1, B: 2, C: 0, D: 0 });
    const shares = voteShares(counts);
    expect(shares.B).toBeCloseTo(2 / 3);
    expect(shares.C).toBe(0);
  });

  it("rounds to whole percents that always total 100", () => {
    for (const counts of [
      { A: 1, B: 1, C: 1, D: 0 },
      { A: 37, B: 20, C: 10, D: 34 },
      { A: 3, B: 3, C: 3, D: 3 },
      { A: 1, B: 0, C: 0, D: 6 },
    ]) {
      const shares = voteShares(counts);
      const total = Object.values(shares).reduce((sum, s) => sum + Math.round(s * 100), 0);
      expect(total).toBe(100);
    }
  });

  it("gives all zeros when nobody voted", () => {
    expect(voteShares({ A: 0, B: 0, C: 0, D: 0 })).toEqual({ A: 0, B: 0, C: 0, D: 0 });
  });
});

