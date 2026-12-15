import { describe, expect, it } from "vitest";
import {
  DURATION_S,
  flareScale,
  floorLevel,
  lampDirection,
  lampLean,
  lampLevel,
  lampPitch,
  lampTilt,
  LAMPS,
  LAMP_COUNT,
  poolLevel,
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
  it("are all off with the lights up and all on, settled, with them down", () => {
    for (const lamp of LAMPS) {
      expect(lampLevel(0, lamp)).toBe(0);
      expect(lampLevel(1, lamp)).toBe(1);
      expect(lampTilt(0, lamp)).toBe(0);
      expect(lampTilt(1, lamp)).toBe(1);
    }
    expect(floorLevel(0)).toBe(0);
    expect(floorLevel(1)).toBe(1);
  });

  it("come on one after another, not all at once", () => {
    const early = LAMPS.map((lamp) => lampLevel(0.3, lamp));
    expect(early.some((level) => level === 0)).toBe(true);
    expect(early.some((level) => level > 0)).toBe(true);
    expect(new Set(LAMPS.map((lamp) => lamp.onset)).size).toBe(LAMP_COUNT);
  });

  it("strike while still pointing up, and are out again only once back there", () => {
    for (const lamp of LAMPS) {
      // Lit before the beam has begun to swing, in either direction.
      expect(lampLevel(lamp.onset + 0.12, lamp)).toBe(1);
      expect(lampTilt(lamp.onset + 0.12, lamp)).toBe(0);
    }
  });

  it("swing from up, through the camera, to the floor", () => {
    for (const lamp of LAMPS) {
      const [, upY, upZ] = lampDirection(lamp, 0);
      expect(upY).toBeGreaterThan(0.9);
      expect(upZ).toBeGreaterThan(0);
      const [, , cameraZ] = lampDirection(lamp, 0.5);
      expect(cameraZ).toBeGreaterThan(0.9);
      const [, floorY, floorZ] = lampDirection(lamp, 1);
      expect(floorY).toBeLessThan(-0.5);
      expect(floorZ).toBeLessThan(0);
      // Each step of the swing is a unit vector.
      for (let tilt = 0; tilt <= 1; tilt += 0.1) {
        expect(Math.hypot(...lampDirection(lamp, tilt))).toBeCloseTo(1, 5);
      }
    }
  });

  it("only pitch: a beam never swings sideways, so it moves in a straight line up and down", () => {
    for (const lamp of LAMPS) {
      const lean = lampDirection(lamp, 0)[0];
      expect(lean).toBeCloseTo(lampLean(lamp), 10);
      for (let tilt = 0; tilt <= 1; tilt += 0.05) {
        const [x, y, z] = lampDirection(lamp, tilt);
        expect(x).toBeCloseTo(lean, 10);
        // Sideways leans no more than a fixed fan, and the rest is up/down/forward.
        expect(Math.hypot(y, z)).toBeCloseTo(Math.sqrt(1 - lean * lean), 10);
      }
      // Pitch only ever goes one way: up, camera, floor.
      let last = Infinity;
      for (let tilt = 0; tilt <= 1; tilt += 0.05) {
        const pitch = lampPitch(lamp, tilt);
        expect(pitch).toBeLessThanOrEqual(last + 1e-9);
        last = pitch;
      }
    }
  });

  it("settle: nothing moves once the lights are down", () => {
    for (const lamp of LAMPS) {
      for (let progress = lamp.onset + 0.5; progress <= 1; progress += 0.05) {
        expect(lampTilt(progress, lamp)).toBe(1);
        expect(lampDirection(lamp, lampTilt(progress, lamp))).toEqual(lampDirection(lamp, 1));
      }
    }
  });

  it("rest on the floor, in the lower part of the frame", () => {
    for (const lamp of LAMPS) {
      expect(lamp.y).toBeGreaterThan(0);
      expect(lamp.y).toBeLessThan(150);
      expect(lamp.floor.y).toBeGreaterThan(600);
      expect(lamp.floor.y).toBeLessThan(STAGE_HEIGHT);
      expect(lamp.floor.x).toBeGreaterThan(-400);
      expect(lamp.floor.x).toBeLessThan(STAGE_WIDTH + 400);
    }
  });

  it("flare biggest facing the camera, and pools show only on the floor", () => {
    expect(flareScale(0.5)).toBeGreaterThan(flareScale(0));
    expect(flareScale(0.5)).toBeGreaterThan(flareScale(1));
    expect(poolLevel(0.5)).toBe(0);
    expect(poolLevel(1)).toBe(1);
  });
});
