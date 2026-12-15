import type { RulesState } from "@/types";

// How the money tree looks while the host explains the rules: as though the
// contestant had won `reached` questions, with that rung boxed or not.
export interface LadderLook {
  reached: number;
  boxed: boolean;
}

// The climb boxes each rung in turn, bottom to top. The top prize then
// flashes four times (off, on) and stays boxed until the host moves on.
export const CLIMB_STEP_MS = 250;
// Each off/on phase is 1/6 s: exactly 4 frames at 24fps and 5 at 30fps.
export const FLASH_MS = 1000 / 6;
export const FLASHES = 4;

export function climbDuration(top: number): number {
  return top * CLIMB_STEP_MS + FLASHES * 2 * FLASH_MS;
}

// What the rules show at `now`, or null when they leave the tree to the game.
export function rulesLadder(rules: RulesState, top: number, now: number): LadderLook | null {
  if (!rules.active) return null;
  if (rules.safeHaven !== null) return { reached: rules.safeHaven, boxed: true };
  if (rules.climbStartedAt === null) return null;

  const elapsed = Math.max(0, now - rules.climbStartedAt);
  const step = Math.floor(elapsed / CLIMB_STEP_MS);
  if (step < top) return { reached: step + 1, boxed: true };

  const flash = Math.floor((elapsed - top * CLIMB_STEP_MS) / FLASH_MS);
  if (flash < FLASHES * 2) return { reached: top, boxed: flash % 2 === 1 };
  return { reached: top, boxed: true };
}
