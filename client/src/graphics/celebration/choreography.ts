// The million-dollar win: a ton of confetti dropped from the ceiling for the
// whole sequence. Everything here is a pure function of the seconds since the
// win (`T`) and a fixed seed, so every view (OBS, the control preview, a view
// that loads late) draws the same shower at the same moment.
//
//   0–4 s    the shower opens thick
//   4–30 s   a steady, heavy rain
//   30–36 s  it thins out and fades

import { RING, ringHead } from "../stageLights/rig";

export { RING_COUNT } from "../stageLights/rig";

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

// After this the layer draws nothing.
export const CELEBRATION_S = 36;
// The whole layer fades out between these.
export const FADE_START_S = 30.5;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// A small seeded generator (mulberry32), so the schedule is the same everywhere.
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Everything fades together at the end.
export const fadeOut = (t: number) =>
  1 - smoothstep(FADE_START_S, CELEBRATION_S, t);

// Gold, silver, and the show's own colours.
export interface Swatch {
  rgb: [number, number, number];
  // 0 = paper, 1 = foil that flashes as it turns.
  metal: number;
  weight: number;
}
export const SWATCHES: Swatch[] = [
  { rgb: [1.0, 0.76, 0.22], metal: 1, weight: 5 },
  { rgb: [1.0, 0.9, 0.55], metal: 1, weight: 2 },
  { rgb: [0.86, 0.9, 0.98], metal: 1, weight: 2 },
  { rgb: [0.05, 0.62, 0.62], metal: 0, weight: 2 },
  { rgb: [0.24, 0.7, 0.37], metal: 0, weight: 1 },
  { rgb: [0.55, 0.24, 0.55], metal: 0, weight: 2 },
  { rgb: [0.95, 0.2, 0.26], metal: 0, weight: 1 },
  { rgb: [0.2, 0.5, 1.0], metal: 0, weight: 1 },
  { rgb: [1.0, 0.45, 0.7], metal: 0, weight: 1 },
];
const TOTAL_WEIGHT = SWATCHES.reduce((sum, swatch) => sum + swatch.weight, 0);
export function pickSwatch(random: number): Swatch {
  let r = random * TOTAL_WEIGHT;
  for (const swatch of SWATCHES) {
    r -= swatch.weight;
    if (r <= 0) return swatch;
  }
  return SWATCHES[0];
}

// --- The shower -------------------------------------------------------------

// Pieces start falling between `from` and `to`; each takes a few seconds to
// cross the frame, so it is still raining as the last of them lands. The
// shower eases in over its first few seconds and eases out over its last.
export const RAIN = { from: 0, to: 29, count: 10000 };
const RAMP_IN_S = 6;
const RAMP_OUT_S = 8;

// How much confetti is starting to fall at time t, relative to the steady rate.
export const rainDensity = (t: number) =>
  smoothstep(RAIN.from, RAIN.from + RAMP_IN_S, t) * (1 - smoothstep(RAIN.to - RAMP_OUT_S, RAIN.to, t));

// The running total of rainDensity, so that start times can be dealt out to
// follow it.
const STEPS = 1450;
let cumulative: number[] | null = null;
function table(): number[] {
  if (cumulative) return cumulative;
  const out = [0];
  const dt = (RAIN.to - RAIN.from) / STEPS;
  for (let i = 0; i < STEPS; i++) out.push(out[i] + rainDensity(RAIN.from + (i + 0.5) * dt));
  cumulative = out;
  return out;
}

// When the piece at fraction `u` (0–1) of the way through starts falling: the
// pieces are dealt out so that the number starting each second follows
// rainDensity.
export function rainStart(u: number): number {
  const total = table();
  const target = clamp01(u) * total[STEPS];
  let low = 0;
  let high = STEPS;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (total[mid] < target) low = mid + 1;
    else high = mid;
  }
  const i = Math.max(1, low);
  const span = total[i] - total[i - 1];
  const within = span > 0 ? (target - total[i - 1]) / span : 0;
  return RAIN.from + ((i - 1 + within) / STEPS) * (RAIN.to - RAIN.from);
}

// --- The ring rig ---------------------------------------------------------
//
// The same 14-light ring as the final five questions' lights down, now
// dancing: each light sweeps to a new random direction every second or two,
// and shifts through the colours as it goes.

// The lights come up as it opens, run through the shower, and fade with it.
export const rigLevel = (t: number) => smoothstep(0, 1.2, t) * fadeOut(t);

type Vec3 = [number, number, number];

interface Waypoint {
  at: number;
  direction: Vec3;
}

const normalise = (v: Vec3): Vec3 => {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
};

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const waypointCache = new Map<number, Waypoint[]>();

// The directions light k sweeps between: out from the ring, just above
// horizontal, as it opens; then random ones, each a second or two apart.
// Mostly down into the room, sometimes right out across it; all around the
// compass, front lights included, so beams come at the camera as well.
function waypointsFor(k: number): Waypoint[] {
  const cached = waypointCache.get(k);
  if (cached) return cached;
  const random = rng(5000 + k * 97);
  const head = ringHead(k);
  const out = normalise([
    (head.x - RING.x) / RING.rx,
    0.12,
    (head.y - RING.y) / RING.ry,
  ]);
  const waypoints: Waypoint[] = [{ at: 0, direction: out }];
  let at = 1.3 + random() * 0.6;
  while (at < CELEBRATION_S + 4) {
    // A random direction that is a good sweep away from the last, but not a
    // whiplash across the room.
    const previous = waypoints[waypoints.length - 1].direction;
    let direction = previous;
    for (let attempt = 0; attempt < 40; attempt++) {
      const yaw = random() * Math.PI * 2;
      // From straight down (0) to nearly level (~1.4 rad).
      const tilt = 0.1 + Math.pow(random(), 0.8) * 1.3;
      direction = [
        Math.sin(tilt) * Math.cos(yaw),
        -Math.cos(tilt),
        Math.sin(tilt) * Math.sin(yaw),
      ];
      const angle = Math.acos(Math.min(1, dot(previous, direction)));
      if (angle > 0.6 && angle < 1.7) break;
    }
    waypoints.push({ at, direction });
    at += 1.4 + random() * 1.4;
  }
  waypointCache.set(k, waypoints);
  return waypoints;
}

// Where light k points at time t (x right, y up, z towards the camera): an
// eased sweep from one waypoint to the next.
export function sweepDirection(k: number, t: number): [number, number, number] {
  const waypoints = waypointsFor(k);
  const time = Math.max(0, t);
  let i = 0;
  while (i < waypoints.length - 2 && waypoints[i + 1].at <= time) i++;
  const from = waypoints[i];
  const to = waypoints[i + 1];
  // Spend most of the gap moving, easing in and out, and a beat at the end.
  const u = smoothstep(
    0,
    1,
    clamp01((time - from.at) / ((to.at - from.at) * 0.8)),
  );
  // Along the arc between the two, so the beam keeps a steady pace.
  const angle = Math.acos(
    Math.min(1, Math.max(-1, dot(from.direction, to.direction))),
  );
  if (angle < 1e-4) return from.direction;
  const a = Math.sin((1 - u) * angle) / Math.sin(angle);
  const b = Math.sin(u * angle) / Math.sin(angle);
  return [
    from.direction[0] * a + to.direction[0] * b,
    from.direction[1] * a + to.direction[1] * b,
    from.direction[2] * a + to.direction[2] * b,
  ];
}

const PALETTE: [number, number, number][] = [
  [1.0, 0.78, 0.3], // gold
  [1.0, 0.25, 0.6], // pink
  [0.55, 0.3, 1.0], // violet
  [0.25, 0.55, 1.0], // blue
  [0.2, 0.9, 0.95], // cyan
  [0.35, 1.0, 0.5], // green
  [1.0, 0.95, 0.85], // warm white
  [1.0, 0.4, 0.2], // orange
];

// Light k's colour at time t: it holds a colour, then melts into the next. The
// lights are staggered, so the colours ripple round the ring.
export function rigColour(k: number, t: number): [number, number, number] {
  const s = Math.max(0, t) / 2.4 + k * 0.57;
  const i = Math.floor(s);
  const f = smoothstep(0.4, 1, s - i);
  const a = PALETTE[i % PALETTE.length];
  const b = PALETTE[(i + 1) % PALETTE.length];
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f,
  ];
}
