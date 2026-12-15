import { describe, expect, it } from "vitest";
import {
  DURATION_S,
  floorLevel,
  lampLevel,
  LAMPS,
  lampTarget,
  LAMP_COUNT,
  stepProgress,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from "./rig";

describe("stepProgress", () => {
  it("takes the full duration to go down, and the same to come back up", () => {
    let progress = 0;
    for (let i = 0; i < DURATION_S * 60; i++) progress = stepProgress(progress, true, 1 / 60);
    expect(progress).toBeCloseTo(1, 5);
    for (let i = 0; i < DURATION_S * 60; i++) progress = stepProgress(progress, false, 1 / 60);
    expect(progress).toBeCloseTo(0, 5);
  });

  it("turns round part-way through", () => {
    const halfway = stepProgress(0, true, DURATION_S / 2);
    expect(halfway).toBeCloseTo(0.5, 5);
    expect(stepProgress(halfway, false, DURATION_S / 4)).toBeCloseTo(0.25, 5);
  });

  it("stays within 0 and 1", () => {
    expect(stepProgress(1, true, 5)).toBe(1);
    expect(stepProgress(0, false, 5)).toBe(0);
  });
});

describe("lamps", () => {
  it("are all off with the lights up and all on with them down", () => {
    for (const lamp of LAMPS) {
      expect(lampLevel(0, lamp)).toBe(0);
      expect(lampLevel(1, lamp)).toBe(1);
    }
    expect(floorLevel(0)).toBe(0);
    expect(floorLevel(1)).toBe(1);
  });

  it("come on one after another, not all at once", () => {
    const halfway = LAMPS.map((lamp) => lampLevel(0.3, lamp));
    expect(halfway.some((level) => level === 0)).toBe(true);
    expect(halfway.some((level) => level > 0)).toBe(true);
    expect(new Set(LAMPS.map((lamp) => lamp.onset)).size).toBe(LAMP_COUNT);
  });

  it("sit along the top of the frame and aim into it", () => {
    for (const lamp of LAMPS) {
      expect(lamp.y).toBeGreaterThan(0);
      expect(lamp.y).toBeLessThan(150);
      for (let time = 0; time < 60; time += 0.9) {
        const target = lampTarget(lamp, time);
        expect(target.y).toBeGreaterThan(lamp.y + 300);
        expect(target.y).toBeLessThan(STAGE_HEIGHT);
        expect(target.x).toBeGreaterThan(-400);
        expect(target.x).toBeLessThan(STAGE_WIDTH + 400);
      }
    }
  });
});
