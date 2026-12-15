import { describe, expect, it } from "vitest";
import {
  CELEBRATION_S,
  fadeOut,
  FADE_START_S,
  pickSwatch,
  RAIN,
  rainStart,
  rng,
  SWATCHES,
} from "./choreography";

describe("the win's confetti shower", () => {
  it("is the same every time, from a seed", () => {
    const a = rng(7);
    const b = rng(7);
    expect(Array.from({ length: 5 }, a)).toEqual(Array.from({ length: 5 }, b));
    expect(rng(8)()).not.toBe(rng(7)());
  });

  it("drops a ton of confetti, from the start to near the end", () => {
    expect(RAIN.count).toBeGreaterThanOrEqual(10000);
    expect(rainStart(0)).toBe(RAIN.from);
    expect(rainStart(1)).toBeCloseTo(RAIN.to, 6);
    expect(RAIN.to).toBeGreaterThanOrEqual(25);
    expect(RAIN.to).toBeLessThan(FADE_START_S);
  });

  it("never starts a piece later than one before it", () => {
    let last = -1;
    for (let i = 0; i <= 100; i++) {
      const at = rainStart(i / 100);
      expect(at).toBeGreaterThanOrEqual(last);
      last = at;
    }
  });

  it("falls steadily: no gap longer than a fraction of a second between pieces", () => {
    const gap = (rainStart(1) - rainStart(1 - 1 / RAIN.count)) * RAIN.count;
    expect(gap).toBeLessThan(0.1 * 1000);
  });

  it("fades out at the end", () => {
    expect(fadeOut(0)).toBe(1);
    expect(fadeOut(FADE_START_S)).toBe(1);
    expect(fadeOut(CELEBRATION_S)).toBe(0);
  });

  it("picks every colour, with gold the most common", () => {
    const counts = new Map<(typeof SWATCHES)[number], number>();
    const random = rng(1);
    for (let i = 0; i < 5000; i++) {
      const swatch = pickSwatch(random());
      counts.set(swatch, (counts.get(swatch) ?? 0) + 1);
    }
    expect(counts.size).toBe(SWATCHES.length);
    expect(Math.max(...counts.values())).toBe(counts.get(SWATCHES[0]));
  });
});
