// The stage lights' choreography, kept free of Three.js so it can be tested.
// Positions are in stage pixels (1920×1080, y down), like the graphics.
//
// Modelled on the show's lights-down shot: over about three seconds the rig
// above the stage switches on, each lamp with a starburst. All the beams
// swing together, down from pointing up to the floor, where they settle and
// stay still for the question; patches of light build across the floor.
// Bringing the lights up plays it backwards: the beams lift off the floor,
// back to pointing up, and go out.
//
// The lamps start and finish together. They flare at different moments only
// because of where they sit: a beam's starburst is biggest as it passes the
// angle at which the lamp faces the camera, and that comes sooner for the
// inner lamps than for the corner ones.

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

// How long the lights take to go all the way down (or up).
export const DURATION_S = 3;

export interface Lamp {
  x: number;
  y: number;
  // Where on the swing (0 = pointing up, 1 = on the floor) the beam faces the
  // camera and the lamp's starburst is at its biggest.
  flareAt: number;
  // Where the beam rests on the floor once the lights are down, in stage
  // pixels: straight below the lamp.
  floor: { x: number; y: number };
}

// Positions read off the reference clip (frame fractions × stage). Two lamps
// high on each side: an inner pair and a corner pair, mirrored. (The show's
// two low lamps in the middle belong to its 3D stage, so they're left out.)
// The inner pair face the camera about a second in, the corners about two.
const at = (fx: number, fy: number) => ({ x: fx * STAGE_WIDTH, y: fy * STAGE_HEIGHT });
export const LAMPS: Lamp[] = [
  { ...at(0.09, 0.08), flareAt: 0.75, floor: at(0.09, 0.88) }, // left corner
  { ...at(0.28, 0.14), flareAt: 0.35, floor: at(0.28, 0.8) }, // left inner
  { ...at(0.72, 0.14), flareAt: 0.35, floor: at(0.72, 0.8) }, // right inner
  { ...at(0.91, 0.08), flareAt: 0.75, floor: at(0.91, 0.88) }, // right corner
];
export const LAMP_COUNT = LAMPS.length;

// Progress (0–1) over which the lamps strike, and over which every beam swings.
export const STRIKE_TO = 0.1;
export const SWING_FROM = 0.1;
export const SWING_TO = 1;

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

// 0–1: how bright the lamps are. They strike together as the sequence begins
// and, with the lights coming up, go out only once the beams are back pointing up.
export const lampLevel = (progress: number) => smoothstep(0, STRIKE_TO, progress);

// A gentle ease: mostly steady, slowing a little into each end. (Plain
// smoothstep is half as fast again as average at its middle and crawls at the
// ends; this is a milder version, never more than 1.25× the average speed.)
export const ease = (t: number) => 0.5 * t + 0.5 * smoothstep(0, 1, t);

// 0–1: how far the beams have swung, from pointing up (0) to the floor (1),
// where they stay. The same for every lamp.
export const swing = (progress: number) => ease(clamp01((progress - SWING_FROM) / (SWING_TO - SWING_FROM)));

// x right, y up, z towards the camera: unit vectors.
export type Direction = [number, number, number];

// How far a beam leans sideways, fixed for the lamp. The lamps point straight
// down, so this is nil; it is kept so a lamp can be given a lean, which stays
// the same through the swing (a beam never swings sideways).
export const lampLean = (lamp: Lamp) => (lamp.floor.x - lamp.x) / 1200;

// The beam's pitch in the plane it moves in, as an angle from the camera
// direction: up and a little forward, to down on the floor. Only pitch
// changes, so a beam moves in a straight line up and down.
export const PITCH_UP = Math.atan2(1, 0.25);
const pitchFloor = (lamp: Lamp) => Math.atan2(-(lamp.floor.y - lamp.y), -300);

export const lampPitch = (lamp: Lamp, swung: number): number =>
  PITCH_UP + (pitchFloor(lamp) - PITCH_UP) * swung;

export function lampDirection(lamp: Lamp, swung: number): Direction {
  const lean = lampLean(lamp);
  const rest = Math.sqrt(1 - lean * lean);
  const pitch = lampPitch(lamp, swung);
  return [lean, Math.sin(pitch) * rest, Math.cos(pitch) * rest];
}

// A lamp's starburst is biggest as its beam faces the camera.
export const flareScale = (lamp: Lamp, swung: number) =>
  0.55 + 0.9 * Math.exp(-(((swung - lamp.flareAt) / 0.18) ** 2));

// The pool of light on the floor shows only once the beam has got there.
export const poolLevel = (swung: number) => smoothstep(0.7, 1, swung);

// The floor's patches of light and the haze build up with the lamps.
export const floorLevel = (progress: number) => smoothstep(0.4, 0.85, progress);
export const hazeLevel = (progress: number) => smoothstep(0.05, 0.7, progress);
