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

  it("gives all zeros when nobody voted", () => {
    expect(voteShares({ A: 0, B: 0, C: 0, D: 0 })).toEqual({ A: 0, B: 0, C: 0, D: 0 });
  });
});

