import { describe, expect, it } from "vitest";
import {
  APPEAR_S,
  DURATION_S,
  FINALE_DURATION_S,
  FINALE_FADE_S,
  RING,
  RING_COUNT,
  RING_MEET_S,
  FLOOR_RING,
  finaleBeamLevel,
  finaleDirection,
  finaleSwing,
  finaleSpread,
  finaleTarget,
  initialLights,
  lensGlare,
  ringFacing,
  ringHead,
  ringLevel,
  sideDirection,
  sideFlare,
  SIDE_SLANT,
  CAMERA_DISTANCE,
  sideProgress,
  SIDE_LAMPS,
  stepLights,
  ease,
  flareScale,
  floorLevel,
  FORWARD_BLEND_S,
  FORWARD_FLARE,
  FORWARD_PROGRESS,
  forwardFlareScale,
  forwardSpin,
  lampDirection,
  lampLean,
  lampLevel,
  lampPitch,
  LAMP_SLANT,
  LAMPS,
  LAMP_COUNT,
  hostBeam,
  HOST_SPOT,
  HOST_OFF_S,
  HOST_ON_S,
  stepHostLight,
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
      let prevX = lampDirection(lamp, 0)[0];
      let faced = false;
      const lean = lampLean(lamp);
      const side = Math.sign(lamp.x - STAGE_WIDTH / 2);
      for (let swung = 0; swung <= 1; swung += 0.02) {
        const pitch = lampPitch(lamp, swung);
        expect(pitch).toBeLessThanOrEqual(last + 1e-9);
        last = pitch;
        if (pitch > 0) faced = true;
        const direction = lampDirection(lamp, swung);
        // Upward and forward poses never lean sideways; always a unit vector.
        if (swung <= 0.45) expect(direction[0]).toBeCloseTo(lean, 10);
        // Lateral blend to the floor angle is monotonic and free of sudden jerks.
        const stepX = (direction[0] - prevX) * side;
        expect(stepX).toBeGreaterThanOrEqual(-1e-6);
        expect(stepX).toBeLessThan(0.015);
        prevX = direction[0];
        expect(Math.hypot(...direction)).toBeCloseTo(1, 5);
      }
      expect(faced).toBe(true);
      expect(lampPitch(lamp, 1)).toBeLessThan(0);
    }
  });

  it("fan slightly outward on screen once settled, rather than angling inward", () => {
    for (const lamp of LAMPS) {
      expect(Math.abs(lampLean(lamp))).toBeLessThan(0.05);
      const [dx, dy, dz] = lampDirection(lamp, 1);
      const fromCentre = lamp.x - STAGE_WIDTH / 2;
      expect(Math.sign(dx)).toBe(Math.sign(fromCentre));
      expect(dy).toBeLessThan(-0.8);
      // In screen space at the floor, the beam stays close to vertical with a gentle outward slant.
      const along = 600;
      const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - along * dz);
      const across = (fromCentre + along * dx) * scale - fromCentre;
      expect(Math.sign(across)).toBe(Math.sign(fromCentre));
      expect(Math.abs(across)).toBeLessThan(60);
    }
    expect(LAMP_SLANT).toBeLessThan(0.2);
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

describe("the final five questions' lights down", () => {
  it("has 14 lights in the rig, mirrored left to right", () => {
    expect(RING_COUNT).toBe(14);
    const heads = Array.from({ length: RING_COUNT }, (_, k) => ringHead(k));
    for (const head of heads) {
      const mirror = heads.find((other) => Math.abs(other.x - (STAGE_WIDTH - head.x)) < 0.01 && Math.abs(other.y - head.y) < 0.01);
      expect(mirror).toBeDefined();
    }
    expect(new Set(heads.map((head) => `${head.x.toFixed(2)},${head.y.toFixed(2)}`)).size).toBe(RING_COUNT);
  });

  it("brings the beams in radially from the edge of the floor to the centre", () => {
    for (let k = 0; k < RING_COUNT; k++) {
      const start = finaleTarget(k, 0);
      const end = finaleTarget(k, FINALE_DURATION_S);
      const centre = STAGE_WIDTH / 2;
      expect(Math.abs(end.x - centre)).toBeLessThan(Math.abs(start.x - centre) * 0.2 + 1);
      // Moving only inward: never back out.
      let last = Math.abs(start.x - centre);
      for (let t = 0; t <= FINALE_DURATION_S; t += 0.05) {
        const gap = Math.abs(finaleTarget(k, t).x - centre);
        expect(gap).toBeLessThanOrEqual(last + 1e-6);
        last = gap;
      }
    }
    expect(finaleSpread(0)).toBe(1);
    expect(finaleSpread(FINALE_DURATION_S)).toBe(0);
  });

  it("lands symmetrically", () => {
    for (let t = 0; t <= FINALE_DURATION_S; t += 0.25) {
      const xs = Array.from({ length: RING_COUNT }, (_, k) => finaleTarget(k, t).x);
      for (const x of xs) {
        expect(xs.some((other) => Math.abs(other - (STAGE_WIDTH - x)) < 0.01)).toBe(true);
      }
    }
  });

  it("fades the beams out as they begin to meet, before they get there", () => {
    expect(finaleBeamLevel(0)).toBe(0);
    for (let t = 0.5; t <= FINALE_DURATION_S; t += 0.01) {
      const spread = finaleSpread(t);
      if (spread >= 0.5) expect(finaleBeamLevel(t)).toBe(1);
      if (spread <= 0.05) expect(finaleBeamLevel(t)).toBe(0);
    }
    expect(finaleBeamLevel(FINALE_DURATION_S)).toBe(0);
  });

  it("picks up speed all the way in", () => {
    let last = 0;
    for (let t = 0.35; t < RING_MEET_S; t += 0.05) {
      const step = finaleSpread(t - 0.05) - finaleSpread(t);
      expect(step).toBeGreaterThan(last);
      last = step;
    }
  });

  it("lands on the floor the corner lamps' pools are on, the front lights nearest the camera", () => {
    for (let k = 0; k < RING_COUNT; k++) {
      const target = finaleTarget(k, 0);
      expect(target.y).toBe(LAMPS[0].floor.y);
      if (ringHead(k).y < RING.y - 1) expect(target.z).toBeGreaterThan(FLOOR_RING.z);
      if (ringHead(k).y > RING.y + 1) expect(target.z).toBeLessThan(FLOOR_RING.z);
    }
  });

  it("is a wide ring, as though seen from close and just under it", () => {
    const heads = Array.from({ length: RING_COUNT }, (_, k) => ringHead(k));
    const xs = heads.map((h) => h.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1300);
    // Within the frame, clear of the blue lights at its corners.
    expect(Math.min(...xs)).toBeGreaterThan(220);
    expect(Math.max(...xs)).toBeLessThan(1700);
    const ys = heads.map((h) => h.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(150);
  });

  it("aims every beam at one fixed point at the end of its sweep", () => {
    const meet = finaleTarget(0, FINALE_DURATION_S);
    for (let k = 0; k < RING_COUNT; k++) {
      const target = finaleTarget(k, RING_MEET_S);
      expect(target.x).toBeCloseTo(meet.x, 6);
      expect(target.y).toBeCloseTo(meet.y, 6);
      expect(target.z).toBeCloseTo(meet.z, 6);
    }
  });

  describe("each light's flare follows how it faces the viewer", () => {
    // The ring's centre-back and centre-front lights, by their place in it.
    const byDepth = Array.from({ length: RING_COUNT }, (_, k) => ({ k, y: ringHead(k).y })).sort((a, b) => a.y - b.y);
    const front = byDepth[0].k; // highest in the frame: nearest us, seen from below
    const back = byDepth[RING_COUNT - 1].k;

    it("has no flare on the lights pointing away at the start, and flares those facing the viewer", () => {
      expect(ringFacing(back, 0)).toBeLessThan(0);
      expect(lensGlare(ringFacing(back, 0))).toBe(0);
      expect(ringFacing(front, 0)).toBeGreaterThan(0.6);
      expect(lensGlare(ringFacing(front, 0))).toBeGreaterThan(0.8);
    });

    it("brings a back light's flare up only as it swings down towards the centre", () => {
      let last = -1;
      let firstGlare = Infinity;
      for (let time = 0; time <= FINALE_DURATION_S; time += 0.05) {
        const glare = lensGlare(ringFacing(back, time));
        if (glare > 0 && firstGlare === Infinity) firstGlare = time;
        // It never goes back to nothing once it has turned round.
        if (last > 0.05) expect(glare).toBeGreaterThan(0);
        last = glare;
      }
      expect(firstGlare).toBeGreaterThan(0.5);
      expect(lensGlare(ringFacing(back, FINALE_DURATION_S))).toBeGreaterThan(0.02);
    });

    it("differs from light to light, so the 14 flares are not all alike", () => {
      for (const time of [0, FINALE_DURATION_S * 0.2, FINALE_DURATION_S * 0.4]) {
        const glares = Array.from({ length: RING_COUNT }, (_, k) => lensGlare(ringFacing(k, time)));
        expect(Math.max(...glares) - Math.min(...glares)).toBeGreaterThan(0.4);
        // The ring mirrors left to right, so they come in matching pairs.
        expect(new Set(glares.map((g) => g.toFixed(2))).size).toBeGreaterThanOrEqual(3);
      }
    });

    it("is a smooth, bounded glare", () => {
      expect(lensGlare(-1)).toBe(0);
      expect(lensGlare(1)).toBe(1);
      for (let facing = -1; facing < 1; facing += 0.01) {
        expect(lensGlare(facing + 0.01)).toBeGreaterThanOrEqual(lensGlare(facing));
      }
    });
  });

  it("has the ring done before the effect ends", () => {
    expect(RING_MEET_S).toBeLessThan(FINALE_DURATION_S);
  });

  it("takes the ring lights out entirely once the transition is over", () => {
    expect(ringLevel(0)).toBe(0);
    expect(ringLevel(1)).toBe(1);
    expect(ringLevel(FINALE_DURATION_S)).toBe(0);
    for (let time = RING_MEET_S; time <= FINALE_DURATION_S; time += 0.05) expect(ringLevel(time)).toBe(0);
  });

  it("starts the beams just above horizontal, the front ones towards the camera", () => {
    for (let k = 0; k < RING_COUNT; k++) {
      const [, y, z] = finaleDirection(k, 0);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(0.2);
      const head = ringHead(k);
      // In front of the ring's middle (higher in the frame, seen from below) points at the camera; behind, away.
      if (head.y < 58 - 1) expect(z).toBeGreaterThan(0);
      if (head.y > 58 + 1) expect(z).toBeLessThan(0);
    }
  });

  it("sweeps every beam steadily down to the floor", () => {
    expect(finaleSwing(0)).toBe(0);
    expect(finaleSwing(FINALE_DURATION_S)).toBe(1);
    for (let k = 0; k < RING_COUNT; k++) {
      let last = Infinity;
      // Steadily down until the beams meet.
      for (let time = 0; time <= FINALE_DURATION_S; time += 0.05) {
        const direction = finaleDirection(k, time);
        expect(Math.hypot(...direction)).toBeCloseTo(1, 5);
        // (A beam can ease back a hair as its target closes in; never by much.)
        expect(direction[1]).toBeLessThanOrEqual(last + 0.03);
        last = direction[1];
      }
      expect(finaleDirection(k, FINALE_DURATION_S)[1]).toBeLessThan(-0.5);
    }
  });

  it("sweeps symmetrically", () => {
    for (const time of [0, 0.4, 0.9, 1.5]) {
      const directions = Array.from({ length: RING_COUNT }, (_, k) => finaleDirection(k, time));
      for (const [x, y, z] of directions) {
        expect(directions.some(([ox, oy, oz]) => Math.abs(ox + x) < 1e-6 && Math.abs(oy - y) < 1e-6 && Math.abs(oz - z) < 1e-6)).toBe(true);
      }
    }
  });

  it("keeps two blue side lights, the corner lamps, mirrored, which sweep like the ordinary lamps", () => {
    expect(SIDE_LAMPS).toHaveLength(2);
    expect(SIDE_LAMPS[0].x + SIDE_LAMPS[1].x).toBeCloseTo(STAGE_WIDTH, 0);
    // They finish sweeping just as the effect ends, and hold there.
    expect(sideProgress(0)).toBe(0);
    expect(sideProgress(FINALE_DURATION_S)).toBe(1);
    const [left, right] = SIDE_LAMPS;
    // Pointing up as they strike, then through the camera, then straight down.
    const start = lampDirection(left, swing(sideProgress(0.1)));
    expect(start[1]).toBeGreaterThan(0.9);
    const settled = lampDirection(left, swing(sideProgress(FINALE_DURATION_S)));
    expect(settled[1]).toBeLessThan(-0.8);
    expect(settled[0]).toBeLessThan(0);
    let faced = false;
    for (let time = 0; time <= FINALE_DURATION_S; time += 0.05) {
      const swung = swing(sideProgress(time));
      if (lampPitch(left, swung) > 0) faced = true;
      // The pair mirror each other.
      expect(lampPitch(left, swung)).toBeCloseTo(lampPitch(right, swung), 10);
    }
    expect(faced).toBe(true);
    expect(sideFlare(0)).toBeGreaterThan(sideFlare(FINALE_DURATION_S));
    // Modest sources, well short of the ordinary lamps' starbursts.
    expect(sideFlare(0)).toBeLessThan(0.7);
  });
});

describe("the blue side lights' sweep", () => {
  it("stays on one line down the picture, almost straight, slanting outwards", () => {
    for (const lamp of SIDE_LAMPS) {
      const x0 = lamp.x - STAGE_WIDTH / 2;
      const y0 = STAGE_HEIGHT / 2 - lamp.y;
      for (let swung = 0; swung <= 1; swung += 0.05) {
        const [dx, dy, dz] = sideDirection(lamp, swung);
        expect(Math.hypot(dx, dy, dz)).toBeCloseTo(1, 6);
        // A point along the beam, as the camera sees it.
        const along = 600;
        const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - along * dz);
        const across = (x0 + along * dx) * scale - x0;
        expect(Math.abs(across)).toBeLessThan(80);
        // Down the picture is outwards.
        if (swung === 0) expect((y0 + along * dy) * scale).toBeGreaterThan(y0);
      }
      const [dx, dy] = sideDirection(lamp, 1);
      expect(dy).toBeLessThan(-0.8);
      expect(Math.sign(dx)).toBe(Math.sign(x0));
    }
    const [left, right] = SIDE_LAMPS.map((lamp) => sideDirection(lamp, 0.6));
    expect(left[0]).toBeCloseTo(-right[0], 6);
    expect(left[1]).toBeCloseTo(right[1], 6);
    expect(SIDE_SLANT).toBeLessThan(0.2);
  });
});

describe("stepLights", () => {
  const run = (state: ReturnType<typeof initialLights>, lights: string, seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) state = stepLights(state, lights, 1 / 60);
    return state;
  };

  it("plays the ordinary effect for the other rounds, both ways", () => {
    let state = run(initialLights(), "round-2", DURATION_S + 0.1);
    expect(state.progress).toBe(1);
    expect(state.finale).toBeNull();
    state = run(state, "up", DURATION_S + 0.1);
    expect(state.progress).toBe(0);
  });

  it("plays the finale on the way down in round 3, and holds it", () => {
    let state = run(initialLights(), "round-3", 1);
    expect(state.finale).toBeCloseTo(1, 1);
    expect(state.progress).toBe(0);
    state = run(state, "round-3", 5);
    expect(state.finale).toBe(FINALE_DURATION_S);
    expect(state.progress).toBe(0);
  });

  it("brings the lights up out of it with the ordinary effect, in reverse", () => {
    let state = run(initialLights(), "round-3", 5);
    state = stepLights(state, "up", 1 / 60);
    expect(state.progress).toBeLessThan(1);
    expect(state.progress).toBeGreaterThan(0.9);
    expect(state.leaving).toBe(true);
    state = run(state, "up", FINALE_FADE_S + 0.1);
    expect(state.finale).toBeNull();
    expect(state.leaving).toBe(false);
    state = run(state, "up", DURATION_S + 0.1);
    expect(state.progress).toBe(0);
  });

  it("starts the reverse from as far through as the finale had got", () => {
    const state = stepLights(run(initialLights(), "round-3", 1), "up", 0);
    expect(state.progress).toBeCloseTo(1 / FINALE_DURATION_S, 1);
  });

  it("puts the lights back where they were without an animation, fading in", () => {
    // After Ask the Audience: straight to the held pose, never part-way.
    let state = initialLights();
    const progresses: number[] = [];
    for (let i = 0; i < Math.round((APPEAR_S + 0.5) * 60); i++) {
      state = stepLights(state, "round-2", 1 / 60, true);
      progresses.push(state.progress);
    }
    expect(new Set(progresses)).toEqual(new Set([1]));
    expect(stepLights(initialLights(), "round-2", 1 / 60, true).appear).toBeLessThan(0.05);
    expect(state.appear).toBe(1);
    // Half way through, half visible.
    let half = stepLights(initialLights(), "round-2", 0, true);
    for (let i = 0; i < Math.round((APPEAR_S / 2) * 60); i++) half = stepLights(half, "round-2", 1 / 60, true);
    expect(half.appear).toBeCloseTo(0.5, 1);
  });

  it("puts the final five's lights back in their held pose the same way", () => {
    let state = stepLights(initialLights(), "round-3", 1 / 60, true);
    expect(state.finale).toBe(FINALE_DURATION_S);
    expect(state.progress).toBe(0);
    expect(state.appear).toBeLessThan(0.05);
    state = run(state, "round-3", APPEAR_S + 0.1);
    expect(state.finale).toBe(FINALE_DURATION_S);
    expect(state.appear).toBe(1);
  });

  it("only snaps when asked: the ordinary effect still plays, fully visible", () => {
    const state = run(initialLights(), "round-2", 1);
    expect(state.progress).toBeGreaterThan(0);
    expect(state.progress).toBeLessThan(1);
    expect(state.appear).toBe(1);
  });

  it("swings up from the floor to forward-spin, rotates, and lifts out to up", () => {
    // Fastest Finger: down on the floor, then forward-spin for the timer, then up.
    let state = run(initialLights(), "fastest-finger", DURATION_S + 0.1);
    expect(state.progress).toBe(1);
    expect(state.forward).toBe(0);
    expect(state.spin).toBe(0);

    state = run(state, "forward-spin", DURATION_S);
    expect(state.progress).toBeCloseTo(FORWARD_PROGRESS, 5);
    expect(state.forward).toBe(1);
    expect(state.spin).toBe(1);
    expect(state.spinAngle).toBeGreaterThan(0);

    state = run(state, "up", DURATION_S);
    expect(state.progress).toBe(0);
    expect(state.forward).toBe(0);
    expect(state.spin).toBe(0);
    expect(state.spinAngle).toBe(0);
  });

  it("holds horizontal without spinning on forward, spins on forward-spin, then swings smoothly back to round-2", () => {
    // Ask the Audience in round-2: floor -> horizontal steady -> spinning -> back down to floor.
    let state = run(initialLights(), "round-2", DURATION_S + 0.1);
    expect(state.progress).toBe(1);

    state = run(state, "forward", DURATION_S);
    expect(state.progress).toBeCloseTo(FORWARD_PROGRESS, 5);
    expect(state.forward).toBe(1);
    expect(state.spin).toBe(0);
    expect(state.spinAngle).toBe(0);

    state = run(state, "forward-spin", 1.5);
    expect(state.spin).toBe(1);
    expect(state.spinAngle).toBeGreaterThan(0.8);

    // Returning to round-2 moves the same rig straight down from FORWARD_PROGRESS to 1.
    const mid = run(state, "round-2", 0.5);
    expect(mid.progress).toBeGreaterThan(FORWARD_PROGRESS);
    expect(mid.progress).toBeLessThan(1);
    expect(mid.appear).toBe(1);

    const settled = run(mid, "round-2", DURATION_S);
    expect(settled.progress).toBe(1);
    expect(settled.forward).toBe(0);
    expect(settled.spin).toBe(0);
  });
});

describe("forward mode", () => {
  it("aims all four lamps horizontally forward at FORWARD_PROGRESS without pivoting", () => {
    const swung = swing(FORWARD_PROGRESS);
    for (const lamp of LAMPS) {
      const [x, y, z] = lampDirection(lamp, swung);
      expect(Math.abs(x)).toBeLessThan(0.05);
      expect(Math.abs(y)).toBeLessThan(0.15);
      expect(z).toBeGreaterThan(0.95);
    }
  });

  it("matches the ordinary swing when forward and spin are 0", () => {
    for (const [index, lamp] of LAMPS.entries()) {
      expect(forwardSpin(lamp, index, 0)).toBe(0);
      expect(forwardFlareScale(lamp, 0.7, 0)).toBe(flareScale(lamp, 0.7));
    }
  });

  it("spins the beam cones symmetrically and uses a restrained flare across all four lamps", () => {
    const swung = swing(FORWARD_PROGRESS);
    expect(forwardSpin(LAMPS[0], 0, 2)).toBeCloseTo(-forwardSpin(LAMPS[3], 3, 2), 6);
    expect(forwardSpin(LAMPS[1], 1, 2)).toBeCloseTo(-forwardSpin(LAMPS[2], 2, 2), 6);
    expect(Math.abs(forwardSpin(LAMPS[0], 0, 2))).toBeGreaterThan(1);

    for (const lamp of LAMPS) {
      expect(forwardFlareScale(lamp, swung, 1)).toBeCloseTo(FORWARD_FLARE, 6);
    }
    expect(FORWARD_FLARE).toBeGreaterThan(0.8);
    expect(FORWARD_FLARE).toBeLessThan(1.1);
    expect(FORWARD_BLEND_S).toBeGreaterThan(0);
  });
});

describe("the ring on the host", () => {
  it("lands every light on the one spot", () => {
    for (let k = 0; k < RING_COUNT; k++) {
      const { direction, length } = hostBeam(k);
      const head = ringHead(k);
      expect(head.x + direction[0] * length).toBeCloseTo(HOST_SPOT.x, 5);
      expect(head.y - direction[1] * length).toBeCloseTo(HOST_SPOT.y, 5);
      expect(direction[2] * length).toBeCloseTo(HOST_SPOT.z, 5);
    }
  });

  it("snaps on and fades out", () => {
    expect(HOST_ON_S).toBeLessThan(HOST_OFF_S);
    expect(stepHostLight(0, true, HOST_ON_S)).toBe(1);
    expect(stepHostLight(1, false, HOST_OFF_S / 2)).toBeCloseTo(0.5, 5);
    expect(stepHostLight(1, false, HOST_OFF_S)).toBe(0);
    expect(stepHostLight(0, false, 1)).toBe(0);
  });
});
