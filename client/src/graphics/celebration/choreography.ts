// The million-dollar win: a ton of confetti dropped from the ceiling for the
// whole sequence. Everything here is a pure function of the seconds since the
// win (`T`) and a fixed seed, so every view (OBS, the control preview, a view
// that loads late) draws the same shower at the same moment.
//
//   0–4 s    the shower opens thick
//   4–30 s   a steady, heavy rain
//   30–36 s  it thins out and fades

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
// cross the frame, so it is still raining as the last of them lands.
export const RAIN = { from: 0, to: 30, count: 12000 };
// When the piece at fraction `u` (0–1) of the way through starts falling:
// thicker at the start, then steady.
export function rainStart(u: number): number {
  return RAIN.from + (RAIN.to - RAIN.from) * Math.pow(u, 1.12);
}
