// The stage lights' choreography, kept free of Three.js so it can be tested.
// Positions are in stage pixels (1920×1080, y down), like the graphics.
//
// Modelled on the show's lights-down shot: over about three seconds the rig
// above the stage switches on, each lamp with a starburst. Each beam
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
  // Progress (0–1) at which the lamp strikes, and over which its beam swings
  // from pointing up to its place on the floor.
  onset: number;
  tiltFrom: number;
  tiltTo: number;
  // Where the beam rests on the floor once the lights are down, in stage pixels.
  floor: { x: number; y: number };
}

// Positions and timings read off the reference clip (frame fractions × stage).
// Two lamps high on each side: an inner pair, which strike first and swing
// through the camera at about a second, and a corner pair, faintly lit from
// the start, which swing through the camera last, at about two seconds. (The
// show's two low lamps in the middle belong to its 3D stage, so they're left
// out.)
const at = (fx: number, fy: number) => ({ x: fx * STAGE_WIDTH, y: fy * STAGE_HEIGHT });
export const LAMPS: Lamp[] = [
  // Left corner, inner; right inner, corner.
  { ...at(0.09, 0.08), onset: 0, tiltFrom: 0.5, tiltTo: 0.98, floor: at(0.2, 0.88) },
  { ...at(0.28, 0.14), onset: 0.06, tiltFrom: 0.18, tiltTo: 0.56, floor: at(0.34, 0.8) },
  { ...at(0.72, 0.14), onset: 0.09, tiltFrom: 0.21, tiltTo: 0.6, floor: at(0.66, 0.8) },
  { ...at(0.91, 0.08), onset: 0.02, tiltFrom: 0.53, tiltTo: 1, floor: at(0.8, 0.88) },
];
export const LAMP_COUNT = LAMPS.length;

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
export const lampTilt = (progress: number, lamp: Lamp) => smoothstep(lamp.tiltFrom, lamp.tiltTo, progress);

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
export const floorLevel = (progress: number) => smoothstep(0.4, 0.85, progress);
export const hazeLevel = (progress: number) => smoothstep(0.05, 0.7, progress);
