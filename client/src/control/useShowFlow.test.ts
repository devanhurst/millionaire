import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startControl, state } from "@/state/store";
import { defaultSnapshot } from "@/state/defaults";
import { lockAnswer, newGame, showAllAnswers, useFiftyFifty, walkAway } from "@/state/actions";
import { alternateStep, nextHiddenAnswer, nextStep } from "./useShowFlow";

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

  describe("after a correct answer that leads to a lights-down", () => {
    // Question 6 has its own lights-down, so after winning question 5 both the
    // money strap and the lights are waiting.
    const winQuestion5 = () => {
      state.game.correctAnswers = 4;
      state.presentation.lights = "round-1";
      run(); // fire question 5
      showAllAnswers();
      lockAnswer("C");
      run(); // reveal
      expect(state.game.correctAnswers).toBe(5);
    };

    it("offers lights down first, with clearing the strap beside it", () => {
      winQuestion5();
      expect(nextStep.value.label).toBe("Lights down");
      expect(alternateStep.value?.label).toBe("Clear the money strap");
      run();
      expect(alternateStep.value).toBeNull();
      expect(nextStep.value.label).toBe("Clear the money strap");
      run();
      expect(nextStep.value.label).toBe("Fire question 6");
    });

    it("lets the strap go first, then lights down", () => {
      winQuestion5();
      alternateStep.value?.run?.();
      expect(state.question.question).toBeNull();
      expect(alternateStep.value).toBeNull();
      expect(nextStep.value.label).toBe("Lights down");
      run();
      expect(nextStep.value.label).toBe("Fire question 6");
    });
  });

  it("offers no answer to show once 50:50 has picked the survivors", () => {
    run();
    run();
    useFiftyFifty();
    expect(nextHiddenAnswer.value).toBeNull();
    expect(state.question.lifelinesUsed).toEqual(["fifty-fifty"]);
  });

  it("ends the game on a wrong answer, then shows the total prize money", () => {
    // Question 6, with question 5 a safe haven at $1,000 passed.
    state.game.correctAnswers = 5;
    state.presentation.lights = "round-2";
    run();
    showAllAnswers();
    lockAnswer("B");
    run();
    expect(state.game.over).toBe(true);
    expect(nextStep.value.label).toBe("Total prize money");
    run();
    expect(state.presentation.totalPrize).toBe(1000);
    expect(nextStep.value.label).toBe("Clear the question");
    run();
    expect(state.presentation.totalPrize).toBeNull();
    expect(nextStep.value.label).toBe("Game over");
    expect(nextStep.value.run).toBeUndefined();
  });

  it("walks away: fade, silent reveal, then the total prize money", () => {
    state.game.correctAnswers = 7;
    state.presentation.lights = "round-2";
    run();
    showAllAnswers();
    walkAway();
    expect(state.question.walkedAway).toBe(true);
    expect(state.question.answerRevealed).toBe(false);
    expect(state.game.over).toBe(false);
    // Nothing can be locked in once they've walked.
    lockAnswer("A");
    expect(state.question.lockedAnswer).toBeNull();

    expect(nextStep.value.label).toBe("Reveal the answer");
    run();
    expect(state.question.answerRevealed).toBe(true);
    expect(state.game.over).toBe(true);
    expect(state.game.correctAnswers).toBe(7);

    expect(nextStep.value.label).toBe("Total prize money");
    run();
    // All seven banked, not just the safe haven.
    expect(state.presentation.totalPrize).toBe(state.questionStack[6].value);
    expect(nextStep.value.label).toBe("Clear the question");
  });

  it("puts the millionaire strap up once the top prize's answer has flashed green", () => {
    vi.useFakeTimers();
    state.game.correctAnswers = 14;
    state.presentation.lights = "round-3";
    run();
    showAllAnswers();
    lockAnswer(state.question.question!.correctAnswer);
    run();
    // The answer shows green first, as for any other question.
    expect(state.question.answerRevealed).toBe(true);
    expect(state.presentation.millionaire).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(state.presentation.millionaire).toBe(true);
    vi.advanceTimersByTime(2000);
    // No money strap, and no total prize money step.
    expect(state.presentation.moneyStrap).toBe(false);
    expect(nextStep.value.label).toBe("Clear the question");
    run();
    expect(state.presentation.millionaire).toBe(false);
    vi.useRealTimers();
  });

  it("puts the millionaire strap up for any top prize, in any currency", () => {
    vi.useFakeTimers();
    state.settings.currencySymbol = "£";
    // A short ladder whose top prize is far from a million.
    state.questionStack.splice(3);
    state.questionStack[2].value = 500;
    state.game.correctAnswers = 2;
    state.presentation.lights = "round-1";
    run();
    showAllAnswers();
    lockAnswer(state.question.question!.correctAnswer);
    run();
    expect(state.game.over).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(state.presentation.millionaire).toBe(true);
    expect(state.presentation.moneyStrap).toBe(false);
    vi.useRealTimers();
  });

  it("keeps the currency symbol through a new game", () => {
    state.settings.currencySymbol = "€";
    newGame();
    expect(state.settings.currencySymbol).toBe("€");
  });
});
