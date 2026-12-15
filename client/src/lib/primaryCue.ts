// Guards the big "next step" button and the space bar against double-triggers.
// The step is recomputed the instant state changes, so a double-click would
// otherwise run two different cues (e.g. lights down, then straight into
// firing the question). Leading-edge: the first press runs immediately, any
// press inside the cooldown is dropped.
export const PRIMARY_CUE_COOLDOWN_MS = 500;

let lastRun = -Infinity;

export function runPrimaryCue(run: (() => void) | undefined, now = performance.now()): boolean {
  if (!run || now - lastRun < PRIMARY_CUE_COOLDOWN_MS) return false;
  lastRun = now;
  run();
  return true;
}

export function resetPrimaryCue() {
  lastRun = -Infinity;
}
