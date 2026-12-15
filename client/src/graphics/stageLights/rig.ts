// The sweeping spotlights' choreography, kept free of Three.js so it can be
// tested. Positions are in stage pixels (1920×1080, y down), like the graphics.

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

export interface RigInput {
  // Seconds, any origin.
  time: number;
  // 0 = lights up, the beams roam the whole stage; 1 = lights down, they have
  // closed in on `aim`.
  focus: number;
  // Where the beams close in: the answer boxes, or the locked one.
  aim: { x: number; y: number };
}

export interface BeamPose {
  // Where the beam lands, in stage pixels.
  x: number;
  y: number;
  // The pool of light's radius in pixels.
  radius: number;
  // 0–1.
  intensity: number;
}

// Where the answers sit; the beams close in on them when nothing is locked.
export const DEFAULT_AIM = { x: STAGE_WIDTH / 2, y: 830 };

// Four lamps along the top of the frame; each beam sweeps on its own rhythm.
export const BEAM_COUNT = 4;
export const RIG_X = [260, 780, 1140, 1660];
const SPEED = [0.52, 0.41, 0.47, 0.58];
const PHASE = [0, 1.7, 3.1, 4.6];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function beamPoses({ time, focus, aim }: RigInput): BeamPose[] {
  return RIG_X.map((rigX, i) => {
    const angle = time * SPEED[i] + PHASE[i];
    // Wide: each beam wanders over the frame. Close: a tight orbit round the aim.
    const wideX = STAGE_WIDTH / 2 + Math.sin(angle) * 820 + (rigX - STAGE_WIDTH / 2) * 0.2;
    const wideY = 420 + Math.sin(angle * 1.3 + 1) * 280;
    const tightX = aim.x + Math.sin(angle * 1.4) * 150 + (i - 1.5) * 70;
    const tightY = aim.y + Math.cos(angle * 1.1) * 28;
    return {
      x: lerp(wideX, tightX, focus),
      y: lerp(wideY, tightY, focus),
      radius: lerp(190, 120, focus),
      intensity: lerp(0.45, 1, focus),
    };
  });
}

// Eases `current` towards `target` by the same amount whatever the frame rate.
export const damp = (current: number, target: number, rate: number, dt: number) =>
  lerp(current, target, 1 - Math.exp(-rate * dt));
