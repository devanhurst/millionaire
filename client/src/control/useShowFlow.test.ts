import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { onGameEvent, startControl, state } from "@/state/store";
import { defaultSnapshot } from "@/state/defaults";
import { clearRulesTree, climbMoneyTree, lockAnswer, newGame, rulesSafeHavens, showRulesSafeHaven, showAllAnswers, useFiftyFifty, walkAway } from "@/state/actions";
import { alternateStep, nextHiddenAnswer, nextStep, rulesActive, safetyNetStep } from "./useShowFlow";
import { formatMoney } from "@/lib/money";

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
      lockAnswer(state.question.question!.correctAnswer);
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

  describe("explaining the rules before question 1", () => {
    const sounds: string[] = [];
    beforeAll(() =>
      onGameEvent((event) => {
        if (event.type === "sfx" && "cue" in event && event.cue) sounds.push(event.cue);
      }),
    );
    beforeEach(() => (sounds.length = 0));

    it("is offered beside lights down, and leaves lights down next", () => {
      expect(nextStep.value.label).toBe("Lights down");
      expect(alternateStep.value?.label).toBe("Explain the rules");
      alternateStep.value?.run?.();
      expect(sounds).toEqual(["soundboard:explain-the-rules"]);
      expect(rulesActive.value).toBe(true);
      expect(state.presentation.moneyTreeVisible).toBe(true);
      expect(nextStep.value.label).toBe("Lights down");
      expect(alternateStep.value?.label).toBe("Finish the rules");
    });

    it("plays the tree's animations in any order", () => {
      alternateStep.value?.run?.();
      showRulesSafeHaven(10);
      expect(state.presentation.rules).toMatchObject({ climbStartedAt: null, safeHaven: 10 });
      climbMoneyTree();
      expect(state.presentation.rules.climbStartedAt).not.toBeNull();
      expect(state.presentation.rules.safeHaven).toBeNull();
      showRulesSafeHaven(5);
      clearRulesTree();
      expect(state.presentation.rules).toEqual({ active: true, climbStartedAt: null, safeHaven: null });
      expect(rulesSafeHavens().map((question) => question.number)).toEqual([5, 10]);

      alternateStep.value?.run?.();
      expect(rulesActive.value).toBe(false);
      expect(alternateStep.value?.label).toBe("Explain the rules");
    });

    it("ends when the lights go down", () => {
      alternateStep.value?.run?.();
      climbMoneyTree();
      run();
      expect(sounds).toContain("lights-down:1");
      expect(state.presentation.rules.active).toBe(false);
      expect(alternateStep.value).toBeNull();
      expect(nextStep.value.label).toBe("Fire question 1");
    });

    it("isn't offered once the game is under way", () => {
      state.game.correctAnswers = 5;
      expect(nextStep.value.label).toBe("Lights down");
      expect(alternateStep.value).toBeNull();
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

  it("plays a 12-question game's sounds by each question's place in its round", () => {
    vi.useFakeTimers();
    // Questions 13–15 go, and the first safe haven moves from 5 to 2.
    state.questionStack.splice(12);
    state.questionStack.forEach((question) => (question.safety = [2, 7, 12].includes(question.number)));
    const cues: string[] = [];
    const stop = onGameEvent((event) => {
      if (event.type === "sfx" && "cue" in event && event.cue) cues.push(event.cue);
    });
    while (!state.game.over) {
      // Lights down and clearing the strap, whichever are due, then fire.
      for (let steps = 0; !nextStep.value.label.startsWith("Fire question") && steps < 3; steps++) run();
      run();
      showAllAnswers();
      lockAnswer(state.question.question!.correctAnswer);
      run(); // reveal
      vi.advanceTimersByTime(3000);
    }
    stop();
    vi.useRealTimers();
    expect(cues).toEqual([
      "lights-down:1", "think-music:1", "correct-answer:1",
      "correct-answer:5",
      ...[6, 7, 8, 9, 10, 11, 12, 13, 14, 15].flatMap((slot) => [
        `lights-down:${slot}`, `think-music:${slot}`, `final-answer:${slot}`, `correct-answer:${slot}`,
      ]),
    ]);
  });

  it("lets the contestant pick their second safety net, and plays round 2 until they do", () => {
    vi.useFakeTimers();
    state.settings.safetyNets = "player-choice";
    const cues: string[] = [];
    const stop = onGameEvent((event) => {
      if (event.type === "sfx" && "cue" in event && event.cue) cues.push(event.cue);
    });
    const offered: number[] = [];
    while (!state.game.over) {
      if (safetyNetStep.value) offered.push(state.game.correctAnswers + 1);
      // The contestant takes question 9 as their net.
      if (state.game.correctAnswers === 8) {
        expect(safetyNetStep.value?.label).toBe("Make Q9 the safety net");
        safetyNetStep.value!.run!();
        expect(safetyNetStep.value?.label).toBe("Q9 is the safety net");
      }
      for (let steps = 0; !nextStep.value.label.startsWith("Fire question") && steps < 3; steps++) run();
      run();
      showAllAnswers();
      lockAnswer(state.question.question!.correctAnswer);
      run();
      vi.advanceTimersByTime(3000);
    }
    stop();
    vi.useRealTimers();
    // Offered from question 6 up to the pick, and not after it.
    expect(offered).toEqual([6, 7, 8, 9]);
    const finalAnswers = cues.filter((cue) => cue.startsWith("final-answer:"));
    expect(finalAnswers).toEqual([6, 7, 8, 10, 11, 12, 13, 14, 14, 15].map((slot) => `final-answer:${slot}`));
    newGame();
    expect(state.game.chosenSafetyNet).toBeNull();
  });

  it("guarantees the picked net after a wrong answer", () => {
    state.settings.safetyNets = "player-choice";
    state.game.correctAnswers = 7;
    state.game.chosenSafetyNet = 7;
    run(); // lights down on question 8
    run(); // fire
    showAllAnswers();
    const wrong = (["A", "B", "C", "D"] as const).find((letter) => letter !== state.question.question!.correctAnswer)!;
    lockAnswer(wrong);
    run(); // reveal
    expect(nextStep.value.detail).toBe(formatMoney(state.questionStack[6].value));
  });

  it("keeps the currency symbol through a new game", () => {
    state.settings.currencySymbol = "€";
    newGame();
    expect(state.settings.currencySymbol).toBe("€");
  });
});
