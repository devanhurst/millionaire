// The stage lights' choreography, kept free of Three.js so it can be tested.
// Positions are in stage pixels (1920×1080, y down), like the graphics.
//
// Modelled on the show's lights-down shot: over about three seconds the rig
// above the stage switches on lamp by lamp, each with a starburst, beams fan
// out and down through haze, and patches of light splash across the floor.
// Bringing the lights up plays it backwards.

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

// How long the lights take to go all the way down (or up).
export const DURATION_S = 3;

export interface Lamp {
  x: number;
  y: number;
  // When in the sequence (0–1) the lamp starts to come on.
  onset: number;
  // The beam's sweep, radians per second, and where in it the beam starts.
  speed: number;
  phase: number;
}

export const LAMP_COUNT = 9;

// Lamps in an arc along the top of the frame, higher at the middle. They come
// on in an order that jumps about rather than running left to right.
const ORDER = [4, 1, 7, 2, 6, 0, 8, 3, 5];
export const LAMPS: Lamp[] = Array.from({ length: LAMP_COUNT }, (_, i) => {
  const across = i / (LAMP_COUNT - 1);
  return {
    x: 140 + across * 1640,
    y: 70 - Math.sin(across * Math.PI) * 35,
    onset: (ORDER.indexOf(i) / (LAMP_COUNT - 1)) * 0.5,
    speed: 0.34 + ((i * 37) % 11) / 60,
    phase: i * 1.9,
  };
});

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const smoothstep = (edge0: number, edge1: number, v: number) => {
  const t = clamp01((v - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

// Moves the sequence's progress (0 = lights up, 1 = lights down) towards where
// the lights are headed at a steady rate, so going up takes as long as coming
// down and a change of mind turns it round from wherever it has got to.
export function stepProgress(progress: number, down: boolean, dt: number): number {
  const step = dt / DURATION_S;
  return down ? Math.min(progress + step, 1) : Math.max(progress - step, 0);
}

// 0–1: how far on a lamp is, with its beam and starburst.
export const lampLevel = (progress: number, lamp: Lamp) => smoothstep(lamp.onset, lamp.onset + 0.45, progress);

// Where a lamp's beam is pointing: out and down from the rig, sweeping slowly.
export function lampTarget(lamp: Lamp, time: number): { x: number; y: number } {
  const angle = time * lamp.speed + lamp.phase;
  const outward = (lamp.x - STAGE_WIDTH / 2) * 0.25;
  return {
    x: lamp.x + outward + Math.sin(angle) * 280,
    y: 760 + Math.sin(angle * 1.37 + 0.6) * 170,
  };
}

// The floor's patches of light and the haze build up with the lamps.
export const floorLevel = (progress: number) => smoothstep(0.2, 0.9, progress);
export const hazeLevel = (progress: number) => smoothstep(0.05, 0.7, progress);
