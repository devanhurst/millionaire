import { describe, expect, it } from "vitest";
import { beamPoses, BEAM_COUNT, damp, DEFAULT_AIM, STAGE_WIDTH } from "./rig";

describe("beamPoses", () => {
  it("has one pose per lamp", () => {
    expect(beamPoses({ time: 0, focus: 0, aim: DEFAULT_AIM })).toHaveLength(BEAM_COUNT);
  });

  it("sweeps while the lights are up", () => {
    const a = beamPoses({ time: 0, focus: 0, aim: DEFAULT_AIM });
    const b = beamPoses({ time: 3, focus: 0, aim: DEFAULT_AIM });
    expect(Math.abs(a[0].x - b[0].x)).toBeGreaterThan(100);
  });

  it("closes in on the aim when the lights go down", () => {
    const aim = { x: 1200, y: 800 };
    for (let time = 0; time < 40; time += 1.3) {
      for (const pose of beamPoses({ time, focus: 1, aim })) {
        expect(Math.abs(pose.x - aim.x)).toBeLessThan(260);
        expect(Math.abs(pose.y - aim.y)).toBeLessThan(50);
      }
    }
  });

  it("stays on the stage while wide", () => {
    for (let time = 0; time < 60; time += 0.7) {
      for (const pose of beamPoses({ time, focus: 0, aim: DEFAULT_AIM })) {
        expect(pose.x).toBeGreaterThan(-100);
        expect(pose.x).toBeLessThan(STAGE_WIDTH + 100);
      }
    }
  });
});

describe("damp", () => {
  it("reaches the same place whatever the frame rate", () => {
    let slow = 0;
    let fast = 0;
    for (let i = 0; i < 30; i++) slow = damp(slow, 1, 3, 1 / 30);
    for (let i = 0; i < 60; i++) fast = damp(fast, 1, 3, 1 / 60);
    expect(slow).toBeCloseTo(fast, 6);
  });
});
