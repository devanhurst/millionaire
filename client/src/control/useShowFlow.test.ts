import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startControl, state } from "@/state/store";
import { defaultSnapshot } from "@/state/defaults";
import { lockAnswer, newGame, revealCorrectAnswer, showAllAnswers, useFiftyFifty } from "@/state/actions";
import { nextHiddenAnswer, nextStep } from "./useShowFlow";
import { hideAnswers } from "./useHideAnswers";

const run = () => nextStep.value.run?.();

describe("the next step through a game", () => {
  beforeAll(() => {
    // Only a control page may change the game, and it saves to localStorage.
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    startControl();
  });

  beforeEach(() => {
    Object.assign(state, defaultSnapshot());
    newGame();
  });

  it("walks lights down, fire, answers, lock and reveal", () => {
    expect(nextStep.value.label).toBe("Lights down");
    run();
    expect(nextStep.value.label).toBe("Fire question 1");
    run();
    expect(nextStep.value.label).toBe("Show answer A");
    run();
    expect(nextStep.value.label).toBe("Show answer B");
    showAllAnswers();
    expect(nextStep.value.run).toBeUndefined();

    lockAnswer("C");
    expect(nextStep.value.label).toBe("Reveal the answer");
    run();
    expect(state.game.correctAnswers).toBe(1);
    // Question 2 plays on question 1's bed, so there is no lights-down.
    expect(nextStep.value.label).toBe("Clear the money strap");
    run();
    expect(nextStep.value.label).toBe("Fire question 2");
  });

  it("keeps the next answer's text off the button while answers are hidden", () => {
    run();
    run();
    expect(nextStep.value.detail).toBe(state.question.question?.answers.A);
    hideAnswers.value = true;
    expect(nextStep.value.label).toBe("Show answer A");
    expect(nextStep.value.detail).toBeUndefined();
    hideAnswers.value = false;
  });

  it("offers no answer to show once 50:50 has picked the survivors", () => {
    run();
    run();
    useFiftyFifty();
    expect(nextHiddenAnswer.value).toBeNull();
    expect(state.question.lifelinesUsed).toEqual(["fifty-fifty"]);
  });

  it("ends the game on a wrong answer and offers nothing to fire", () => {
    run();
    run();
    showAllAnswers();
    lockAnswer("A");
    run();
    expect(state.game.over).toBe(true);
    expect(nextStep.value.label).toBe("Clear the question");
    run();
    expect(nextStep.value.label).toBe("Game over");
    expect(nextStep.value.run).toBeUndefined();
  });

  it("ends the game on a walk-away", () => {
    run();
    run();
    showAllAnswers();
    // The Walk away button reveals the answer with nothing locked in.
    revealCorrectAnswer();
    expect(state.game.over).toBe(true);
    expect(state.game.correctAnswers).toBe(0);
    expect(nextStep.value.label).toBe("Clear the question");
  });
});
