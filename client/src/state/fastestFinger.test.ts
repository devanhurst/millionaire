import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { onGameEvent, startControl, state } from "@/state/store";
import { defaultSnapshot } from "@/state/defaults";
import { FASTEST_FINGER_TIMING, sweepMs } from "@/lib/fastestFinger";
import { fastestFingerStep } from "@/control/useFastestFingerFlow";
import { recordFastestFingerAnswer, syncRoster } from "./fastestFinger";
import type { GameEvent } from "@/types";

const run = () => fastestFingerStep.value.run?.();
const label = () => fastestFingerStep.value.label;

describe("a round of Fastest Finger", () => {
  const events: GameEvent[] = [];

  beforeAll(() => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    startControl();
    onGameEvent((event) => events.push(event));
  });

  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(state, defaultSnapshot());
    events.length = 0;
    syncRoster([
      { id: "ann", name: "ANN", online: true },
      { id: "ben", name: "BEN", online: true },
      { id: "cal", name: "CAL", online: false },
    ]);
  });

  afterEach(() => vi.useRealTimers());

  const cues = () => events.flatMap((event) => (event.type === "sfx" && "cue" in event && event.cue ? [event.cue] : []));

  it("admits newcomers while auto-admit is on, and only then", () => {
    expect(state.fastestFinger.contestants).toEqual(["ann", "ben", "cal"]);
    state.fastestFinger.autoAdmit = false;
    syncRoster([{ id: "dee", name: "DEE", online: true }]);
    expect(state.audience.roster.map((member) => [member.name, member.online])).toEqual([
      ["ANN", false],
      ["BEN", false],
      ["CAL", false],
      ["DEE", true],
    ]);
    expect(state.fastestFinger.contestants).toEqual(["ann", "ben", "cal"]);
  });

  it("walks through the rules, question, answers, order and results", async () => {
    expect(label()).toBe("Explain the rules");
    run();
    expect(cues()).toEqual(["fastest-finger:rules"]);
    run();
    // The lights go down first, and the question goes up a second later.
    expect(state.presentation.lights).toBe("fastest-finger");
    expect(cues()).toContain("fastest-finger:question");
    expect(state.fastestFinger.phase).toBe("rules");
    run();
    await vi.advanceTimersByTimeAsync(FASTEST_FINGER_TIMING.questionAfterLightsMs);
    expect(state.fastestFinger.phase).toBe("question");
    // Only the contestants online when the question goes up play.
    expect(state.fastestFinger.players.map((player) => player.name)).toEqual(["ANN", "BEN"]);

    run();
    expect(label()).toBe("Here come the answers…");
    expect(state.presentation.lights).toBe("forward-spin");
    await vi.advanceTimersByTimeAsync(FASTEST_FINGER_TIMING.answersAtMs);
    expect(state.fastestFinger.phase).toBe("answering");
    expect(state.presentation.lights).toBe("forward-spin");
    expect(cues()).toContain("fastest-finger:think");

    const { roundId } = state.fastestFinger;
    recordFastestFingerAnswer("ann", roundId!, ["D", "B", "A", "C"], 5460);
    recordFastestFingerAnswer("ann", roundId!, ["A", "B", "C", "D"], 1000);
    recordFastestFingerAnswer("ben", roundId!, ["D", "B", "C", "A"], 3000);
    recordFastestFingerAnswer("cal", roundId!, ["D", "B", "A", "C"], 2000);
    expect(Object.keys(state.fastestFinger.responses)).toEqual(["ann", "ben"]);
    expect(state.fastestFinger.responses.ann.answer).toEqual(["D", "B", "A", "C"]);

    await vi.advanceTimersByTimeAsync(state.fastestFinger.timeLimit * 1000);
    expect(state.fastestFinger.phase).toBe("closed");
    expect(state.presentation.lights).toBe("up");

    expect(label()).toBe("Bring in the order");
    run();
    expect(label()).toBe("Show first: D");
    for (let place = 1; place <= 4; place++) run();
    expect(cues().filter((cue) => cue.startsWith("fastest-finger:order-"))).toHaveLength(4);
    expect(label()).toBe("Show the contestants");
    run();
    expect(label()).toBe("Who got it right?");
    run();
    expect(state.fastestFinger.winnerShown).toBe(false);
    expect(cues()).toContain("fastest-finger:results");
    await vi.advanceTimersByTimeAsync(sweepMs(state.fastestFinger.players.length) + FASTEST_FINGER_TIMING.winnerAfterSweepMs);
    expect(state.fastestFinger.winnerShown).toBe(true);
    // The winner's sting comes a second after their name starts to flash.
    expect(cues()).not.toContain("fastest-finger:winner");
    await vi.advanceTimersByTimeAsync(FASTEST_FINGER_TIMING.winnerStingAfterFlashMs);
    expect(cues()).toContain("fastest-finger:winner");

    expect(label()).toBe("Finish: ANN to the hot seat");
    run();
    expect(state.fastestFinger.phase).toBe("idle");
    expect(state.fastestFinger.contestants).toEqual(["ben", "cal"]);
    expect(state.fastestFinger.hotSeat).toBe("ann");
    expect(state.game.contestant).toBe("ANN");
    expect(state.fastestFinger.questionIndex).toBe(1);
    expect(state.presentation.lights).toBe("up");
  });

  it("takes no answer that was too slow or arrives too late", async () => {
    run();
    run();
    await vi.advanceTimersByTimeAsync(FASTEST_FINGER_TIMING.questionAfterLightsMs);
    run();
    await vi.advanceTimersByTimeAsync(FASTEST_FINGER_TIMING.answersAtMs);
    const { roundId, timeLimit } = state.fastestFinger;
    recordFastestFingerAnswer("ann", roundId!, ["D", "B", "A", "C"], timeLimit * 1000 + 1);
    recordFastestFingerAnswer("ben", "old-round", ["D", "B", "A", "C"], 1000);
    expect(state.fastestFinger.responses).toEqual({});

    // Made in time but still in flight as the keypads close.
    run();
    recordFastestFingerAnswer("ann", roundId!, ["D", "B", "A", "C"], 4000);
    expect(state.fastestFinger.responses.ann.ms).toBe(4000);
    run();
    recordFastestFingerAnswer("ben", roundId!, ["D", "B", "A", "C"], 4000);
    expect(state.fastestFinger.responses.ben).toBeUndefined();
  });

  it("won't start over a question in the main game", () => {
    state.question.question = state.questionStack[0];
    expect(fastestFingerStep.value.run).toBeUndefined();
  });
});
