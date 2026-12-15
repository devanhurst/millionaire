import { describe, expect, it } from "vitest";
import {
  CELEBRATION_S,
  fadeOut,
  FADE_START_S,
  pickSwatch,
  RAIN,
  rainStart,
  rigColour,
  rigLevel,
  RING_COUNT,
  rng,
  SWATCHES,
  sweepDirection,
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

  it("eases the shower in at the start and out at the end", () => {
    // How many pieces start falling in each second.
    const perSecond = (from: number) => {
      let n = 0;
      for (let i = 0; i < RAIN.count; i++) {
        const at = rainStart(i / RAIN.count);
        if (at >= from && at < from + 1) n++;
      }
      return n;
    };
    const steady = perSecond(14);
    expect(perSecond(0)).toBeLessThan(steady * 0.1);
    expect(perSecond(1)).toBeLessThan(perSecond(3));
    expect(perSecond(3)).toBeLessThan(perSecond(5));
    expect(perSecond(5)).toBeLessThan(steady * 1.001);
    expect(perSecond(28)).toBeLessThan(steady * 0.1);
    expect(perSecond(26)).toBeLessThan(perSecond(23));
    expect(perSecond(23)).toBeLessThan(perSecond(21.5));
    // In between it is a steady, heavy rain.
    expect(perSecond(10)).toBeGreaterThan(steady * 0.97);
    expect(perSecond(18)).toBeGreaterThan(steady * 0.97);
    expect(steady).toBeGreaterThan(400);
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

describe("the ring rig's dance", () => {
  const lights = Array.from({ length: RING_COUNT }, (_, k) => k);
  const times = Array.from({ length: 360 }, (_, i) => i * 0.1);

  it("comes up as it opens, and goes with the fade", () => {
    expect(rigLevel(0)).toBe(0);
    expect(rigLevel(2)).toBe(1);
    expect(rigLevel(CELEBRATION_S)).toBe(0);
  });

  it("starts each beam just above horizontal, pointing out from the ring", () => {
    for (const k of lights) {
      const [, y] = sweepDirection(k, 0);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(0.3);
    }
  });

  it("always points along a unit vector, and sweeps smoothly", () => {
    for (const k of lights) {
      let last = sweepDirection(k, 0);
      for (const t of times) {
        const d = sweepDirection(k, t);
        expect(Math.hypot(...d)).toBeCloseTo(1, 5);
        // No jumps: the beam never moves more than ~0.25 rad in a tenth of a second.
        expect(
          Math.hypot(d[0] - last[0], d[1] - last[1], d[2] - last[2]),
        ).toBeLessThan(0.25);
        last = d;
      }
    }
  });

  it("goes in random directions, differently for each light, all through the shower", () => {
    const distinct = new Set(
      lights.map((k) =>
        sweepDirection(k, 12)
          .map((v) => v.toFixed(2))
          .join(),
      ),
    );
    expect(distinct.size).toBeGreaterThan(RING_COUNT - 2);
    for (const k of lights) {
      const yaws = times.map((t) => {
        const [x, , z] = sweepDirection(k, t);
        return Math.atan2(z, x);
      });
      // It doesn't just settle: it keeps travelling across the whole time.
      const late = yaws.slice(200);
      expect(Math.max(...late) - Math.min(...late)).toBeGreaterThan(0.5);
    }
    // Some beams come at the camera and some go away from it.
    const zs = lights.flatMap((k) => times.map((t) => sweepDirection(k, t)[2]));
    expect(Math.max(...zs)).toBeGreaterThan(0.5);
    expect(Math.min(...zs)).toBeLessThan(-0.5);
  });

  it("sweeps the same way every time", () => {
    expect(sweepDirection(3, 7.3)).toEqual(sweepDirection(3, 7.3));
  });

  it("shifts through the colours, smoothly, rippling round the ring", () => {
    for (const k of lights) {
      let last = rigColour(k, 0);
      const seen = new Set<string>();
      for (const t of times) {
        const c = rigColour(k, t);
        for (const v of c) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
        expect(
          Math.hypot(c[0] - last[0], c[1] - last[1], c[2] - last[2]),
        ).toBeLessThan(0.1);
        seen.add(c.map((v) => v.toFixed(1)).join());
        last = c;
      }
      expect(seen.size).toBeGreaterThan(8);
    }
    expect(rigColour(0, 5)).not.toEqual(rigColour(1, 5));
  });
});
