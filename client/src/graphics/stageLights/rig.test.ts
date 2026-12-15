import { describe, expect, it } from "vitest";
import {
  DURATION_S,
  ease,
  flareScale,
  floorLevel,
  lampDirection,
  lampLean,
  lampLevel,
  lampPitch,
  LAMPS,
  LAMP_COUNT,
  poolLevel,
  stepProgress,
  swing,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  STRIKE_TO,
  SWING_FROM,
  SWING_TO,
} from "./rig";

describe("stepProgress", () => {
  it("takes the full duration to go down, and the same to come back up", () => {
    let progress = 0;
    for (let i = 0; i < DURATION_S * 60; i++) progress = stepProgress(progress, true, 1 / 60);
    expect(progress).toBeCloseTo(1, 5);
    for (let i = 0; i < DURATION_S * 60; i++) progress = stepProgress(progress, false, 1 / 60);
    expect(progress).toBeCloseTo(0, 5);
  });

  it("turns round part-way", () => {
    const halfway = stepProgress(0, true, DURATION_S / 2);
    expect(halfway).toBeCloseTo(0.5, 5);
    expect(stepProgress(halfway, false, DURATION_S / 4)).toBeCloseTo(0.25, 5);
  });

  it("stays within 0 and 1", () => {
    expect(stepProgress(1, true, 5)).toBe(1);
    expect(stepProgress(0, false, 5)).toBe(0);
  });
});

describe("the swing", () => {
  it("is the same for every lamp: one start, one end", () => {
    // `swing` takes no lamp: all four beams are at the same point in it at once.
    expect(swing(0)).toBe(0);
    expect(swing(SWING_FROM)).toBe(0);
    expect(swing(SWING_TO)).toBe(1);
    expect(STRIKE_TO).toBeLessThanOrEqual(SWING_FROM);
  });

  it("is lit, and pointing up, before it starts", () => {
    expect(lampLevel(0)).toBe(0);
    expect(lampLevel(SWING_FROM)).toBe(1);
    expect(swing(SWING_FROM)).toBe(0);
  });

  it("never speeds up much: at most 1.25× its average speed", () => {
    let fastest = 0;
    let last = ease(0);
    for (let t = 0.001; t <= 1.0001; t += 0.001) {
      fastest = Math.max(fastest, (ease(t) - last) / 0.001);
      last = ease(t);
    }
    expect(fastest).toBeLessThanOrEqual(1.26);
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBeCloseTo(1, 10);
    // And it never stalls at the ends either.
    expect((ease(0.01) - ease(0)) / 0.01).toBeGreaterThan(0.4);
  });

  it("only goes one way, and settles", () => {
    let last = -1;
    for (let p = 0; p <= 1; p += 0.01) {
      expect(swing(p)).toBeGreaterThanOrEqual(last);
      last = swing(p);
    }
    expect(swing(1)).toBe(1);
  });
});

describe("lamps", () => {
  it("are the show's four high lamps: an inner and a corner pair, mirrored", () => {
    expect(LAMPS).toHaveLength(LAMP_COUNT);
    expect(LAMP_COUNT).toBe(4);
    const [cornerLeft, innerLeft, innerRight, cornerRight] = LAMPS;
    expect(cornerLeft.x + cornerRight.x).toBeCloseTo(STAGE_WIDTH, 0);
    expect(innerLeft.x + innerRight.x).toBeCloseTo(STAGE_WIDTH, 0);
    for (const lamp of LAMPS) {
      expect(lamp.y).toBeGreaterThan(0);
      expect(lamp.y).toBeLessThan(STAGE_HEIGHT * 0.2);
    }
    expect(cornerLeft.y).toBeLessThan(innerLeft.y);
    expect(cornerLeft.x).toBeLessThan(innerLeft.x);
  });

  it("flare at different moments because of where they are: inner first, corners last", () => {
    const peak = (lamp: (typeof LAMPS)[number]) => {
      let best = 0;
      let at = 0;
      for (let p = 0; p <= 1; p += 0.001) {
        const scale = flareScale(lamp, swing(p));
        if (scale > best) [best, at] = [scale, p];
      }
      return at * DURATION_S;
    };
    const [cornerLeft, innerLeft, innerRight, cornerRight] = LAMPS;
    expect(peak(innerLeft)).toBeCloseTo(peak(innerRight), 1);
    expect(peak(cornerLeft)).toBeCloseTo(peak(cornerRight), 1);
    for (const inner of [innerLeft, innerRight]) {
      expect(peak(inner)).toBeGreaterThan(0.8);
      expect(peak(inner)).toBeLessThan(1.5);
    }
    for (const corner of [cornerLeft, cornerRight]) {
      expect(peak(corner)).toBeGreaterThan(1.9);
      expect(peak(corner)).toBeLessThan(2.6);
    }
  });

  it("swing from up, through the camera, to the floor, in a straight line", () => {
    for (const lamp of LAMPS) {
      const [, upY, upZ] = lampDirection(lamp, 0);
      expect(upY).toBeGreaterThan(0.9);
      expect(upZ).toBeGreaterThan(0);
      const [, floorY, floorZ] = lampDirection(lamp, 1);
      expect(floorY).toBeLessThan(-0.5);
      expect(floorZ).toBeLessThan(0);
      // Pitch only ever goes one way, and so passes the camera on the way.
      let last = Infinity;
      let faced = false;
      const lean = lampLean(lamp);
      for (let swung = 0; swung <= 1; swung += 0.02) {
        const pitch = lampPitch(lamp, swung);
        expect(pitch).toBeLessThanOrEqual(last + 1e-9);
        last = pitch;
        if (pitch > 0) faced = true;
        const direction = lampDirection(lamp, swung);
        // Never swings sideways, and is always a unit vector.
        expect(direction[0]).toBeCloseTo(lean, 10);
        expect(Math.hypot(...direction)).toBeCloseTo(1, 5);
      }
      expect(faced).toBe(true);
      expect(lampPitch(lamp, 1)).toBeLessThan(0);
    }
  });

  it("point straight down once settled, not towards the middle", () => {
    for (const lamp of LAMPS) {
      expect(Math.abs(lampLean(lamp))).toBeLessThan(0.05);
      const [x, y] = lampDirection(lamp, 1);
      expect(Math.abs(x)).toBeLessThan(0.05);
      expect(y).toBeLessThan(-0.8);
    }
  });

  it("rest on the floor, in the lower part of the frame", () => {
    for (const lamp of LAMPS) {
      expect(lamp.floor.y).toBeGreaterThan(STAGE_HEIGHT * 0.7);
      expect(lamp.floor.y).toBeLessThan(STAGE_HEIGHT);
    }
  });

  it("show their pool only once on the floor", () => {
    expect(poolLevel(0.5)).toBe(0);
    expect(poolLevel(1)).toBe(1);
    expect(floorLevel(0)).toBe(0);
    expect(floorLevel(1)).toBe(1);
  });
});
