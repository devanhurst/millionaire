import { describe, expect, it } from "vitest";
import { defaultSnapshot } from "@/state/defaults";
import { SOUND_CUES } from "./soundCues";
import { cuesToWarm } from "./warmCues";
import type { Question } from "@/types";

const stack = Array.from({ length: 15 }, (_, i) => ({ number: i + 1, value: i + 1 }) as Question);

describe("cuesToWarm", () => {
  it("holds only a few files before the game, not the whole library", () => {
    const state = defaultSnapshot();
    state.questionStack = stack;
    const cues = cuesToWarm(state);
    expect(cues.length).toBeLessThan(Object.keys(SOUND_CUES).length / 2);
    expect(cues).toContain("lights-down:1");
    expect(cues).toContain("fastest-finger:question");
    expect(cues).not.toContain("lifelines:phone-a-friend:prelude");
  });

  it("follows the question on screen and the next one, with the lifelines", () => {
    const state = defaultSnapshot();
    state.questionStack = stack;
    state.question.question = stack[7];
    state.game.correctAnswers = 7;
    const cues = cuesToWarm(state);
    expect(cues).toEqual(expect.arrayContaining(["think-music:8", "final-answer:8", "correct-answer:8", "lights-down:8"]));
    expect(cues).toContain("lifelines:phone-a-friend:prelude");
    expect(cues).not.toContain("think-music:12");
    expect(cues).not.toContain("fastest-finger:question");
  });
});
