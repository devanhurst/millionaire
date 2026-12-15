import { describe, expect, it } from "vitest";
import { CLIMB_STEP_MS, FLASH_MS, climbDuration, rulesLadder } from "./rulesLadder";

const climb = { active: true, climbStartedAt: 1000, safeHaven: null };

describe("the money tree while the rules are explained", () => {
  it("leaves the tree to the game outside the rules", () => {
    expect(rulesLadder({ active: false, climbStartedAt: 1000, safeHaven: null }, 15, 2000)).toBeNull();
    expect(rulesLadder({ active: true, climbStartedAt: null, safeHaven: null }, 15, 2000)).toBeNull();
  });

  it("boxes each rung in turn, bottom to top", () => {
    expect(rulesLadder(climb, 15, 1000)).toEqual({ reached: 1, boxed: true });
    expect(rulesLadder(climb, 15, 1000 + CLIMB_STEP_MS)).toEqual({ reached: 2, boxed: true });
    expect(rulesLadder(climb, 15, 1000 + 14 * CLIMB_STEP_MS)).toEqual({ reached: 15, boxed: true });
  });

  it("flashes the top prize four times, then leaves it boxed", () => {
    const topAt = 1000 + 15 * CLIMB_STEP_MS;
    const looks = Array.from({ length: 8 }, (_, flash) => rulesLadder(climb, 15, topAt + (flash + 0.5) * FLASH_MS));
    expect(looks.map((look) => look?.boxed)).toEqual([false, true, false, true, false, true, false, true]);
    expect(looks.every((look) => look?.reached === 15)).toBe(true);
    expect(rulesLadder(climb, 15, 1000 + climbDuration(15))).toEqual({ reached: 15, boxed: true });
  });

  it("shows a safe haven as though reached", () => {
    expect(rulesLadder({ active: true, climbStartedAt: null, safeHaven: 5 }, 15, 0)).toEqual({ reached: 5, boxed: true });
  });
});
