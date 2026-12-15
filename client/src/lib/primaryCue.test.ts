import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRIMARY_CUE_COOLDOWN_MS, resetPrimaryCue, runPrimaryCue } from "./primaryCue";

describe("runPrimaryCue", () => {
  beforeEach(resetPrimaryCue);

  it("runs the first press and drops a quick second one", () => {
    const run = vi.fn();
    expect(runPrimaryCue(run, 1000)).toBe(true);
    expect(runPrimaryCue(run, 1000 + 150)).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("allows the next press once the cooldown has passed", () => {
    const run = vi.fn();
    runPrimaryCue(run, 1000);
    expect(runPrimaryCue(run, 1000 + PRIMARY_CUE_COOLDOWN_MS)).toBe(true);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("does nothing without a step, and doesn't start a cooldown", () => {
    expect(runPrimaryCue(undefined, 1000)).toBe(false);
    const run = vi.fn();
    expect(runPrimaryCue(run, 1001)).toBe(true);
  });
});
