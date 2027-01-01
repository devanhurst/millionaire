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

// How far the scene's camera stands from the rig, in stage pixels.
export const CAMERA_DISTANCE = 1800;

// How long the lights take to go all the way down (or up).
export const DURATION_S = 3;

export interface Lamp {
  x: number;
  y: number;
  // Where on the swing (0 = pointing up, 1 = on the floor) the beam faces the
  // camera and the lamp's starburst is at its biggest.
  flareAt: number;
  // What the beam aims at once the lights are down, in stage pixels: straight
  // below the lamp. `y` is the floor's height; the beam tilts back as it falls,
  // so it lands (and throws its pool) a little further in and up the frame.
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

// How far a white lamp's beam slants outwards on its way down the frame (px
// across per px down), scaled by each lamp's distance from the centre so the
// four beams fan gently like the blue side lights.
export const LAMP_SLANT = 0.06;

export function lampDirection(lamp: Lamp, swung: number): Direction {
  const lean = lampLean(lamp);
  const rest = Math.sqrt(1 - lean * lean);
  const pitch = lampPitch(lamp, swung);
  const y = Math.sin(pitch) * rest;
  const z = Math.cos(pitch) * rest;
  // Blend smoothly from straight ahead (up and forward poses) to the final
  // perspective-compensated downward angle over the whole downward half of the
  // swing, so there is no sudden lateral jerk as the beam passes straight down.
  const down = smoothstep(0.45, 1, swung);
  if (down === 0) return [lean, y, z];
  const pitchEnd = pitchFloor(lamp);
  const fromCentre = lamp.x - STAGE_WIDTH / 2;
  const edgeOffset = STAGE_WIDTH / 2 - LAMPS[0].x;
  const slant = LAMP_SLANT * (fromCentre / edgeOffset);
  const xFloor =
    lean +
    (-fromCentre / CAMERA_DISTANCE) * (Math.cos(pitchEnd) * rest) +
    slant * (-Math.sin(pitchEnd) * rest);
  const x = lean + (xFloor - lean) * down;
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

// A lamp's starburst is biggest as its beam faces the camera.
export const flareScale = (lamp: Lamp, swung: number) =>
  0.55 + 0.9 * Math.exp(-(((swung - lamp.flareAt) / 0.18) ** 2));

// The pool of light on the floor shows only once the beam has got there.
export const poolLevel = (swung: number) => smoothstep(0.7, 1, swung);

// The floor's patches of light and the haze build up with the lamps.
export const floorLevel = (progress: number) => smoothstep(0.4, 0.85, progress);
export const hazeLevel = (progress: number) => smoothstep(0.05, 0.7, progress);

// ---------------------------------------------------------------------------
// The final five questions' lights-down (state "round-3"): a different, one-way
// effect, after the show's. A circular rig in the middle of the studio brings
// 14 lights down radially: their beams start out at the edge of the floor and
// close in on the centre, faster and faster, and fade out as they begin to meet
// there. Two lights at the sides cast blue down
// to the floor corners, and stay. Lights up is the ordinary effect, in reverse;
// this one never plays backwards.

// When the ring's beams would all meet at the centre, if they didn't go out
// just before.
export const RING_MEET_S = 2.3;
// The whole effect, with the blue side lights settled.
export const FINALE_DURATION_S = 2.5;
// The blue side lights keep the ordinary sweep's pace.
const SIDE_DURATION_S = 2.5;
// How long the finale's side lights take to go out as the lights come up.
export const FINALE_FADE_S = 0.4;

export const RING_COUNT = 14;
// The rig is a ring of lights in the truss across the top of the frame, seen
// from just below and close to it, so it is wide and its near side is higher
// in the frame than its far side (the lights cut off at the top are the ones
// closest to us). Offset by half a step so the lights mirror left to right.
export const RING = { x: STAGE_WIDTH / 2, y: 70, rx: 700, ry: 95 };
// The circle the beams land on, at full spread, lying on the floor the corner
// lamps' gobo pools are on: `y` is its height, and `z` (towards the camera) and
// `rz` are its middle and its depth.
export const FLOOR_RING = { x: STAGE_WIDTH / 2, y: LAMPS[0].floor.y, z: -300, rx: 780, rz: 300 };

const ringAngle = (k: number) => Math.PI / RING_COUNT + (2 * Math.PI * k) / RING_COUNT;

// Where light k sits in the rig.
export const ringHead = (k: number) => ({
  x: RING.x + Math.cos(ringAngle(k)) * RING.rx,
  y: RING.y + Math.sin(ringAngle(k)) * RING.ry,
});

// The ring's motion, 0–1 from `from` seconds until the beams meet: it picks up
// speed all the way, so the beams are at their fastest as they come together.
const rush = (t: number, from: number) => clamp01((t - from) / (RING_MEET_S - from)) ** 1.4;

// How far out the beams land: 1 at the edge of the floor, 0 once they have
// all met at the one point at the centre.
export const finaleSpread = (t: number) => 1 - rush(t, 0.3);

// Where light k's beam lands: straight out from the centre, at the same angle
// as the light sits in the ring. The lights at the front (higher in the frame)
// land nearer the camera.
export const finaleTarget = (k: number, t: number) => {
  const spread = finaleSpread(t);
  return {
    x: FLOOR_RING.x + Math.cos(ringAngle(k)) * FLOOR_RING.rx * spread,
    y: FLOOR_RING.y,
    z: FLOOR_RING.z - Math.sin(ringAngle(k)) * FLOOR_RING.rz * spread,
  };
};

// The beams come on, hold while they close in, and fade as they begin to meet
// (their spotlights start to overlap): they are out before they get there.
export const finaleBeamLevel = (t: number) => smoothstep(0.15, 0.5, t) * smoothstep(0.06, 0.42, finaleSpread(t));
// The lights themselves go out with them: nothing of the ring is left once the
// transition is over.
export const ringLevel = (t: number) => smoothstep(0.1, 0.4, t) * smoothstep(0, 0.4, finaleSpread(t));

// How far each beam has swung from its starting pitch down to its place on the
// floor.
export const finaleSwing = (t: number) => rush(t, 0.1);

// Where light k's beam points (x right, y up, z towards the camera). It starts
// just above horizontal, pointing straight out from the middle of the ring, so
// the lights at the front point towards the camera and those at the back away
// from it; then it sweeps down to its place on the floor.
export function finaleDirection(k: number, t: number): Direction {
  const angle = ringAngle(k);
  const head = ringHead(k);
  const target = finaleTarget(k, t);
  // Seen from below, the near side of the ring is the one higher in the frame.
  const start = [Math.cos(angle), 0.12, -Math.sin(angle)];
  const end = [target.x - head.x, -(target.y - head.y), target.z];
  const endLength = Math.hypot(...end);
  const swung = finaleSwing(t);
  const mixed = start.map((v, i) => v * (1 - swung) + (end[i] / endLength) * swung);
  const length = Math.hypot(...mixed);
  return [mixed[0] / length, mixed[1] / length, mixed[2] / length];
}

// Where the viewer's eye is, for how the ring's lights face: in the middle of
// the frame, below the ring and in front of it (stage px from the top left, z
// towards the camera), as though we were almost under it.
const VIEWER = { x: STAGE_WIDTH / 2, y: 700, z: 1100 };

// How squarely light k's lens faces the viewer at time t: 1 looking straight
// into it, 0 side on, negative pointing away.
export function ringFacing(k: number, t: number): number {
  const head = ringHead(k);
  const [dx, dy, dz] = finaleDirection(k, t);
  // y is up here, as in the directions.
  const to = [VIEWER.x - head.x, head.y - VIEWER.y, VIEWER.z];
  const length = Math.hypot(...to);
  return (dx * to[0] + dy * to[1] + dz * to[2]) / length;
}

// A light's glare, 0–1, from how it faces: none while it points away from or
// past the viewer, growing as it turns towards them.
export const lensGlare = (facing: number) => smoothstep(0, 0.7, facing);

// The two blue side lights are the corner lamps, in blue. They sweep just as
// the ordinary lamps do (strike pointing up, swing through the camera, settle
// almost straight down on the floor corners), timed to finish as the effect ends, and
// then they hold.
export const SIDE_LAMPS: Lamp[] = [LAMPS[0], LAMPS[3]];
// How far a side light's beam slants outwards on its way down the frame (px
// across per px down). Kept at 0 so the beams fall straight down the frame
// with their outer shafts reaching the edge of the picture.
export const SIDE_SLANT = 0;
// Where a side light's beam points. It has the ordinary lamps' pitch, but these
// hang so far out that perspective would fan a beam swung straight at us out
// sideways and back. So it leans to make up for that, and in the picture it
// stays on one line, almost straight down, the whole way through.
export function sideDirection(lamp: Lamp, swung: number): Direction {
  const pitch = lampPitch(lamp, swung);
  const y = Math.sin(pitch);
  const z = Math.cos(pitch);
  const fromCentre = lamp.x - STAGE_WIDTH / 2;
  const x = (-fromCentre / CAMERA_DISTANCE) * z - Math.sign(fromCentre) * SIDE_SLANT * y;
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}
// How far through the ordinary sweep the side lights are, 0–1.
export const sideProgress = (t: number) => clamp01(t / SIDE_DURATION_S);
// Their sources are modest: scaled by `flareScale` as the beam passes the camera.
export const sideFlare = (t: number) => 0.6 - 0.25 * smoothstep(0.4, 1.4, t);

// ---------------------------------------------------------------------------
// Forward mode (states "forward" and "forward-spin", used during Ask the
// Audience and Fastest Finger's timer): the four lamps point roughly 90°
// forward towards the viewer without pivoting sideways. In "forward-spin"
// their streaked beam cones rotate around their own axes for dynamicity.

// Where along the ordinary 0–1 sweep the beams point ~90° forward at the viewer.
export const FORWARD_PROGRESS = 0.48;
// How quickly the forward flare and axial spin ramp in and out.
export const FORWARD_BLEND_S = 0.6;
// Balanced starburst scale when pointing forward towards the viewer.
export const FORWARD_FLARE = 0.95;

const stepTowards = (value: number, target: number, step: number) =>
  value < target ? Math.min(value + step, target) : Math.max(value - step, target);

// Axial rotation (radians) of a lamp's streaked beam cone while spinning,
// mirrored left to right so the shafts spin symmetrically without pivoting.
export function forwardSpin(lamp: Lamp, index: number, spinAngle: number): number {
  if (spinAngle === 0) return 0;
  const mirror = lamp.x > STAGE_WIDTH / 2 ? -1 : 1;
  const speed = index === 0 || index === LAMP_COUNT - 1 ? 0.9 : 1.15;
  return mirror * spinAngle * speed;
}

// Starburst scale for a lamp: blends to a crisp, moderate flare across all
// four lamps while pointing forward towards the viewer.
export function forwardFlareScale(lamp: Lamp, swung: number, forward: number): number {
  const base = flareScale(lamp, swung);
  if (forward <= 0) return base;
  const blend = smoothstep(0, 1, forward);
  return base * (1 - blend) + FORWARD_FLARE * blend;
}

// What the stage lights are doing. `progress` is the ordinary effect (0 = up,
// 1 = down); `forward` is the 0–1 blend into the forward pose; `spin` is the
// 0–1 axial rotation speed and `spinAngle` its integrated angle; `finale` is
// how many seconds into the final-five effect (null when it isn't showing),
// `leaving` once the lights come up out of it.
export interface LightsState {
  progress: number;
  forward: number;
  spin: number;
  spinAngle: number;
  finale: number | null;
  leaving: boolean;
  fade: number;
  // How visible the whole layer is, 0–1: it fades in when the lights come back
  // without an animation to get there.
  appear: number;
}

export const initialLights = (): LightsState => ({
  progress: 0,
  forward: 0,
  spin: 0,
  spinAngle: 0,
  finale: null,
  leaving: false,
  fade: 1,
  appear: 1,
});

// How long the lights take to fade in when they come back with no animation.
// The same as the dimming over the picture, so the two come in together.
export const APPEAR_S = 2;

// `instant`: the lights are going down to where they belong with no animation
// to get there (after Ask the Audience in round 3): they are put in place, at
// rest, and the layer fades in.
export function stepLights(state: LightsState, lights: string, dt: number, instant = false): LightsState {
  const appear = Math.min(1, state.appear + dt / APPEAR_S);
  const isForward = lights === "forward" || lights === "forward-spin";
  const isSpinning = lights === "forward-spin";
  if (lights === "round-3") {
    const snap = instant && (state.finale === null || state.leaving);
    return {
      progress: 0,
      forward: 0,
      spin: 0,
      spinAngle: 0,
      finale: snap ? FINALE_DURATION_S : Math.min((state.finale ?? 0) + dt, FINALE_DURATION_S),
      leaving: false,
      fade: 1,
      appear: snap ? (state.leaving ? clamp01(state.progress) : 0) : appear,
    };
  }
  if (instant && lights !== "up" && !isForward && state.finale === null && (state.progress < 1 || state.forward > 0)) {
    return {
      ...state,
      progress: 1,
      forward: 0,
      spin: 0,
      spinAngle: 0,
      appear: state.forward > 0 ? 0 : clamp01(state.progress),
    };
  }
  const next = { ...state, appear };
  // Out of the finale: the ordinary effect plays in reverse, from as far
  // through as the finale had got, while the finale's side lights go out.
  if (state.finale !== null && !state.leaving) {
    next.leaving = true;
    next.fade = 1;
    next.progress = clamp01(state.finale / FINALE_DURATION_S);
  }
  if (next.leaving) {
    next.fade = Math.max(0, next.fade - dt / FINALE_FADE_S);
    if (next.fade === 0) {
      next.finale = null;
      next.leaving = false;
    }
  }
  if (isForward) {
    next.progress = stepTowards(next.progress, FORWARD_PROGRESS, dt / DURATION_S);
    const nearForward = Math.abs(next.progress - FORWARD_PROGRESS) < 0.15;
    if (nearForward) {
      next.forward = Math.min(1, state.forward + dt / FORWARD_BLEND_S);
      next.spin = isSpinning
        ? Math.min(1, state.spin + dt / FORWARD_BLEND_S)
        : Math.max(0, state.spin - dt / FORWARD_BLEND_S);
    } else {
      next.spin = Math.max(0, state.spin - dt / FORWARD_BLEND_S);
    }
    next.spinAngle = state.spinAngle + dt * next.spin;
  } else {
    next.forward = Math.max(0, state.forward - dt / FORWARD_BLEND_S);
    next.spin = Math.max(0, state.spin - dt / FORWARD_BLEND_S);
    next.spinAngle = state.spinAngle + dt * next.spin;
    next.progress = stepProgress(next.progress, lights !== "up", dt);
    if (next.progress === 0 && next.finale === null) {
      next.forward = 0;
      next.spin = 0;
      next.spinAngle = 0;
    }
  }
  return next;
}

// ---------------------------------------------------------------------------
// Ask the Host: the ring over the studio comes on in bright white, every light
// on the host, and fades away when they have given their answer. Nothing swings, and the other lights stay where they are, dimmed.

// Where the host is: the middle of the floor the other lights land on.
export const HOST_SPOT = { x: FLOOR_RING.x, y: FLOOR_RING.y, z: FLOOR_RING.z };
// How long the lamps take to come on: just enough not to be a cut.
export const HOST_ON_S = 0.12;
// How long they take to fade out, under the dismissal as it rings away.
export const HOST_OFF_S = 1;

export const stepHostLight = (level: number, on: boolean, dt: number) =>
  stepTowards(level, on ? 1 : 0, dt / (on ? HOST_ON_S : HOST_OFF_S));

// Where light k points, and how far away the host's spot is.
export function hostBeam(k: number): { direction: Direction; length: number } {
  const head = ringHead(k);
  const to = [HOST_SPOT.x - head.x, head.y - HOST_SPOT.y, HOST_SPOT.z];
  const length = Math.hypot(...to);
  return { direction: [to[0] / length, to[1] / length, to[2] / length], length };
}
