import { toRaw } from "vue";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { FASTEST_FINGER_TIMING } from "@/lib/fastestFinger";
import { audienceScreen } from "@/sync/hackboxScreens";
import { recordVote, revealResults, startVoting, tallyVotes, useAskTheAudience, voteOpen, voteShares } from "./actions";
import { defaultSnapshot } from "./defaults";
import { explainFastestFingerRules, pullFastestFinger, showFastestFingerQuestion, syncRoster } from "./fastestFinger";
import { startControl, state } from "./store";

describe("vote tallying", () => {
  it("counts one ballot per voter and converts to shares", () => {
    const counts = tallyVotes({ v1: "B", v2: "B", v3: "A" });
    expect(counts).toEqual({ A: 1, B: 2, C: 0, D: 0 });
    const shares = voteShares(counts);
    expect(shares.B).toBeCloseTo(2 / 3);
    expect(shares.C).toBe(0);
  });

  it("rounds to whole percents that always total 100", () => {
    for (const counts of [
      { A: 1, B: 1, C: 1, D: 0 },
      { A: 37, B: 20, C: 10, D: 34 },
      { A: 3, B: 3, C: 3, D: 3 },
      { A: 1, B: 0, C: 0, D: 6 },
    ]) {
      const shares = voteShares(counts);
      const total = Object.values(shares).reduce((sum, s) => sum + Math.round(s * 100), 0);
      expect(total).toBe(100);
    }
  });

  it("gives all zeros when nobody voted", () => {
    expect(voteShares({ A: 0, B: 0, C: 0, D: 0 })).toEqual({ A: 0, B: 0, C: 0, D: 0 });
  });
});


describe("the audience room", () => {
  const phone = (id: string) => JSON.stringify(audienceScreen(state, id));
  const keypad = '"type":"Choices"';

  beforeAll(() => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    startControl();
  });

  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(state, defaultSnapshot());
    state.settings.lifelines = ["first", "second"].map((id) => ({ id, kind: "ask-the-audience", held: false }));
    state.question.question = structuredClone(toRaw(state.questionStack[0]));
    syncRoster([
      { id: "ann", name: "ANN", online: true },
      { id: "ben", name: "BEN", online: true },
    ]);
  });

  afterEach(() => vi.useRealTimers());

  it("lets the Fastest Finger winner vote", () => {
    state.fastestFinger.hotSeat = "ann";
    expect(phone("ann")).toContain("You're in the hot seat");
    useAskTheAudience("first");
    expect(phone("ann")).toContain("the question is about to appear");
    startVoting();
    expect(phone("ann")).toContain(keypad);
    recordVote("ann", state.askTheAudience.voteId!, "B");
    expect(phone("ann")).toContain("Vote received!");
    revealResults();
    expect(state.askTheAudience.results.B).toBe(1);
  });

  it("starts a second vote afresh, with nothing counted from the first", () => {
    useAskTheAudience("first");
    startVoting();
    const firstVote = state.askTheAudience.voteId!;
    recordVote("ann", firstVote, "A");
    revealResults();
    useAskTheAudience("second");
    expect(phone("ann")).toContain("the question is about to appear");
    startVoting();
    expect(phone("ann")).toContain(keypad);
    recordVote("ann", firstVote, "A");
    expect(state.askTheAudience.votes).toEqual({});
    recordVote("ann", state.askTheAudience.voteId!, "C");
    expect(state.askTheAudience.votes).toEqual({ ann: "C" });
  });

  it("is cleared by Fastest Finger, without reopening a finished vote", () => {
    useAskTheAudience("first");
    startVoting();
    recordVote("ann", state.askTheAudience.voteId!, "A");
    revealResults();
    state.fastestFinger.hotSeat = "ben";
    explainFastestFingerRules();
    for (const id of ["ann", "ben"]) expect(phone(id)).toContain("You're playing **Fastest Finger First**");
    expect(voteOpen()).toBe(false);
    pullFastestFinger();
    for (const id of ["ann", "ben"]) expect(phone(id)).toContain("Welcome to the audience");
  });

  it("is cleared by Fastest Finger when the rules are skipped and a vote is still open", async () => {
    useAskTheAudience("first");
    startVoting();
    state.fastestFinger.hotSeat = "ben";
    showFastestFingerQuestion();
    for (const id of ["ann", "ben"]) expect(phone(id)).toContain("Welcome to the audience");
    expect(state.askTheAudience.voting).toBe(false);
    await vi.advanceTimersByTimeAsync(FASTEST_FINGER_TIMING.questionAfterLightsMs);
    for (const id of ["ann", "ben"]) expect(phone(id)).toContain("Get ready");
    pullFastestFinger();
  });

  it("ends a Fastest Finger round left on when the audience is asked", async () => {
    showFastestFingerQuestion();
    await vi.advanceTimersByTimeAsync(FASTEST_FINGER_TIMING.questionAfterLightsMs);
    expect(phone("ann")).toContain("Get ready");
    useAskTheAudience("first");
    startVoting();
    expect(state.fastestFinger.phase).toBe("idle");
    expect(phone("ann")).toContain(keypad);
  });
});
