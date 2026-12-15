// The stage lights' choreography, kept free of Three.js so it can be tested.
// Positions are in stage pixels (1920×1080, y down), like the graphics.
//
// Modelled on the show's lights-down shot: over about three seconds the rig
// above the stage switches on lamp by lamp, each with a starburst. Each beam
// swings down from pointing up, through pointing at the camera, to the floor,
// where it settles and stays still for the question; patches of light build
// across the floor. Bringing the lights up plays it backwards: the beams lift
// off the floor, through the camera, back to pointing up, and go out.

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

// How long the lights take to go all the way down (or up).
export const DURATION_S = 3;

export interface Lamp {
  x: number;
  y: number;
  // When in the sequence (0–1) the lamp starts to come on.
  onset: number;
  // Where the beam rests on the floor once the lights are down, in stage pixels.
  floor: { x: number; y: number };
}

export const LAMP_COUNT = 9;

// Lamps in an arc along the top of the frame, higher at the middle. They come
// on in an order that jumps about rather than running left to right.
const ORDER = [4, 1, 7, 2, 6, 0, 8, 3, 5];
export const LAMPS: Lamp[] = Array.from({ length: LAMP_COUNT }, (_, i) => {
  const across = i / (LAMP_COUNT - 1);
  const x = 140 + across * 1640;
  return {
    x,
    y: 70 - Math.sin(across * Math.PI) * 35,
    onset: (ORDER.indexOf(i) / (LAMP_COUNT - 1)) * 0.5,
    // Fanned out across the floor, and held there: the beams don't wander.
    floor: { x: x + (x - STAGE_WIDTH / 2) * 0.3 + ((i % 3) - 1) * 110, y: 700 + ((i * 5) % 4) * 55 },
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

// 0–1: how bright a lamp is. It strikes quickly as the sequence reaches it and,
// with the lights coming up, goes out only once its beam is back pointing up.
export const lampLevel = (progress: number, lamp: Lamp) => smoothstep(lamp.onset, lamp.onset + 0.12, progress);

// 0–1: how far a lamp's beam has swung, from pointing up (0), through pointing
// at the camera (0.5), to the floor (1), where it stays.
export const lampTilt = (progress: number, lamp: Lamp) =>
  smoothstep(lamp.onset + 0.12, lamp.onset + 0.5, progress);

// x right, y up, z towards the camera: unit vectors.
export type Direction = [number, number, number];

// How far a beam leans sideways, fixed for the lamp: it fans out across the
// floor, but never swings sideways.
export const lampLean = (lamp: Lamp) => (lamp.floor.x - lamp.x) / 1200;

// The beam's pitch in the plane it moves in, as an angle from the camera
// direction: up and a little forward, then at the camera, then down to the
// floor. Pitch is all that changes, so a beam moves in a straight line up
// and down.
const pitchUp = Math.atan2(1, 0.25);
const pitchCamera = Math.atan2(0.12, 1);
const pitchFloor = (lamp: Lamp) => Math.atan2(-(lamp.floor.y - lamp.y), -300);

export function lampPitch(lamp: Lamp, tilt: number): number {
  const floor = pitchFloor(lamp);
  return tilt < 0.5
    ? pitchUp + (pitchCamera - pitchUp) * smoothstep(0, 1, tilt * 2)
    : pitchCamera + (floor - pitchCamera) * smoothstep(0, 1, tilt * 2 - 1);
}

export function lampDirection(lamp: Lamp, tilt: number): Direction {
  const lean = lampLean(lamp);
  const rest = Math.sqrt(1 - lean * lean);
  const pitch = lampPitch(lamp, tilt);
  return [lean, Math.sin(pitch) * rest, Math.cos(pitch) * rest];
}

// A lamp's starburst is biggest as its beam points at the camera.
export const flareScale = (tilt: number) => 0.55 + 0.9 * Math.sin(Math.PI * tilt);

// The pool of light on the floor shows only once the beam has got there.
export const poolLevel = (tilt: number) => smoothstep(0.7, 1, tilt);

// The floor's patches of light and the haze build up with the lamps.
export const floorLevel = (progress: number) => smoothstep(0.2, 0.9, progress);
export const hazeLevel = (progress: number) => smoothstep(0.05, 0.7, progress);
