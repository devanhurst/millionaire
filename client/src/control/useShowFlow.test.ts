import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { onGameEvent, snapshot, startControl, state, withDefaults } from "@/state/store";
import { defaultSnapshot } from "@/state/defaults";
import { availableLifelines } from "./lifelines";
import { switchShort } from "./useGameSetup";
import { blankStack, clearFallbackStack, editableStack, alternatesMissing, loadQuestionStack, moveQuestion, pingLifeline, pullQuestion, revealCorrectAnswer, setFallbackStack, setLifelineEnabled, setLifelineHeld, addLifeline, moveLifeline, removeLifeline, endPhoneAFriendEarly, startPhoneAFriendCountdown, updateQuestion, useAskTheHost, usePhoneAFriend, useSwitchTheQuestion, clearRulesTree, climbMoneyTree, lockAnswer, newGame, rulesSafeHavens, setFormat, setMillionaireTitle, showRulesSafeHaven, showAllAnswers, startVoting, revealResults, toggleLifeline, toggleAnswerVisibility, toggleLifelinesShown, unlockAnswer, useDoubleDip, useAskTheAudience, useFiftyFifty, walkAway } from "@/state/actions";
import type { Lifeline } from "@/types";
import { hostAwaitsAnswer, lifelinesInGame } from "@/lib/lifelines";
import { bobHouse, kevinSmith } from "@/lib/questionStacks";
import { alternateStep, answersLockable, lifelinePlayable, nextHiddenAnswer, nextStep, rulesActive } from "./useShowFlow";

const run = () => nextStep.value.run?.();

// Puts a lifeline in the show, in the game unless it's held, with its kind for its id.
const give = (kind: Lifeline, { id = kind as string, held = false } = {}) => {
  state.settings.lifelines.push({ id, kind, held });
  if (held) state.game.lifelinesOut.push(id);
};
const inGame = () => lifelinesInGame(state).map(({ id }) => id);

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

  it("shows the lifelines over the answers until they need to be seen", () => {
    toggleLifelinesShown();
    expect(state.presentation.lifelinesShown).toBe(false); // no question up
    run(); // lights down
    run(); // fire
    const dismissals = [
      toggleLifelinesShown,
      () => useFiftyFifty("fifty-fifty"),
      () => useAskTheAudience("ask-the-audience"),
      () => lockAnswer("A"),
    ];
    showAllAnswers();
    for (const dismiss of dismissals) {
      toggleLifelinesShown();
      expect(state.presentation.lifelinesShown).toBe(true);
      dismiss();
      expect(state.presentation.lifelinesShown).toBe(false);
    }
    toggleLifelinesShown();
    expect(state.presentation.lifelinesShown).toBe(false); // an answer is locked in
  });

  describe("round 1's lights", () => {
    // The lights go down on question 1 and stay down through the round's
    // correct answers; they come up on the safe haven question, or a wrong answer.
    const answerCurrent = (correct: boolean) => {
      run(); // fire
      showAllAnswers();
      const right = state.question.question!.correctAnswer;
      lockAnswer(correct ? right : right === "A" ? "B" : "A");
      run(); // reveal
    };

    it("go down on question 1 and stay down while round 1 is answered correctly", () => {
      run(); // lights down
      expect(state.presentation.lights).toBe("round-1");
      answerCurrent(true);
      expect(state.game.correctAnswers).toBe(1);
      expect(state.presentation.lights).toBe("round-1");
      run(); // clear the money strap
      answerCurrent(true);
      expect(state.game.correctAnswers).toBe(2);
      expect(state.presentation.lights).toBe("round-1");
    });

    it("come up on the first safe haven question", () => {
      state.game.correctAnswers = 4;
      state.presentation.lights = "round-1";
      answerCurrent(true);
      expect(state.game.correctAnswers).toBe(5);
      expect(state.presentation.lights).toBe("up");
    });

    it("come up on a wrong answer in round 1", () => {
      run(); // lights down
      answerCurrent(false);
      expect(state.game.over).toBe(true);
      expect(state.presentation.lights).toBe("up");
    });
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
        if (event.type === "sfx" && event.action === "fade") sounds.push("fade");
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
      expect(sounds).toContain("fade");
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
    showAllAnswers();
    useFiftyFifty("fifty-fifty");
    expect(nextHiddenAnswer.value).toBeNull();
    expect(state.question.lifelinesUsed.map(({ kind }) => kind)).toEqual(["fifty-fifty"]);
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
    // The lights come up straight away.
    expect(state.presentation.lights).toBe("up");
    // The host can still sample a guess, which doesn't change the outcome.
    lockAnswer("A");
    expect(state.question.lockedAnswer).toBe("A");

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
    // A 12-question ladder whose top prize is far from a million.
    setFormat(12);
    state.questionStack[11].value = 500;
    state.game.correctAnswers = 11;
    run(); // lights down
    run(); // fire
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
    setFormat(12);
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

  describe("switching format", () => {
    const havens = () => state.questionStack.filter((question) => question.safety).map((question) => question.number);

    it("goes to 12 by dropping round 1's questions 2–4, and starts a new game", () => {
      const fifteen = state.questionStack.map((question) => question.text);
      state.game.correctAnswers = 3;
      setFormat(12);
      expect(state.questionStack.map((question) => question.text)).toEqual([fifteen[0], ...fifteen.slice(4)]);
      expect(state.questionStack.map((question) => question.number)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
      expect(havens()).toEqual([2, 7, 12]);
      expect(state.game.correctAnswers).toBe(0);
    });

    it("goes back to 15 with three blank questions after question 1, valued between it and the safety net", () => {
      setFormat(12);
      const [first, net] = state.questionStack;
      setFormat(15);
      expect(state.questionStack).toHaveLength(15);
      expect(state.questionStack.slice(1, 4).map((question) => question.text)).toEqual(["", "", ""]);
      const values = state.questionStack.slice(0, 5).map((question) => question.value);
      expect(values[0]).toBe(first.value);
      expect(values[4]).toBe(net.value);
      expect([...values].sort((a, b) => a - b)).toEqual(values);
      expect(havens()).toEqual([5, 10, 15]);
    });

    it("won't play a stack of any other length", () => {
      state.questionStack.splice(13);
      expect(nextStep.value.label).toBe("Stack must have 15 or 12 questions");
      expect(nextStep.value.run).toBeUndefined();
      setFormat(12);
      expect(nextStep.value.label).toBe("Lights down");
    });
  });

  it("keeps the currency symbol through a new game", () => {
    state.settings.currencySymbol = "€";
    newGame();
    expect(state.settings.currencySymbol).toBe("€");
  });

  it("sanitizes the winning strap title to uppercase, blocks emoji, caps at 14 characters, and keeps it through a new game", () => {
    setMillionaireTitle("café🎉 champ!");
    expect(state.settings.millionaireTitle).toBe("CAFÉ CHAMP!");
    setMillionaireTitle("über champion 2026!!");
    expect(state.settings.millionaireTitle).toBe("ÜBER CHAMPION ");
    newGame();
    expect(state.settings.millionaireTitle).toBe("ÜBER CHAMPION ");
  });

  describe("Ask the Audience and the lights", () => {
    it("brings the lights horizontal, spins while voting, and moves the same rig back down on reveal", () => {
      state.presentation.lights = "round-2";
      run();
      useAskTheAudience("ask-the-audience");
      expect(state.presentation.lights).toBe("forward");
      expect(state.presentation.lightsInstant).toBe(false);
      startVoting();
      expect(state.presentation.lights).toBe("forward-spin");
      expect(state.presentation.lightsInstant).toBe(false);
      revealResults({ A: 1, B: 2, C: 3, D: 4 });
      expect(state.presentation.lights).toBe("round-2");
      expect(state.presentation.lightsInstant).toBe(false);
      expect(state.askTheAudience.lightsRestore).toBeNull();
    });

    it("brings back the final five's lights at rest with instant fade-in", () => {
      state.presentation.lights = "round-3";
      run();
      useAskTheAudience("ask-the-audience");
      expect(state.presentation.lights).toBe("forward");
      revealResults({ A: 1, B: 2, C: 3, D: 4 });
      expect(state.presentation.lights).toBe("round-3");
      expect(state.presentation.lightsInstant).toBe(true);
    });

    it("brings the lights back up when they were up to begin with", () => {
      useAskTheAudience("ask-the-audience");
      expect(state.presentation.lights).toBe("forward");
      startVoting();
      expect(state.presentation.lights).toBe("forward-spin");
      revealResults({ A: 1, B: 2, C: 3, D: 4 });
      expect(state.presentation.lights).toBe("up");
      expect(state.presentation.lightsInstant).toBe(false);
    });

    it("keeps the lights to restore through a second use before the results", () => {
      state.presentation.lights = "round-2";
      run();
      useAskTheAudience("ask-the-audience");
      toggleLifeline("ask-the-audience");
      useAskTheAudience("ask-the-audience");
      revealResults({ A: 1, B: 2, C: 3, D: 4 });
      expect(state.presentation.lights).toBe("round-2");
      expect(state.presentation.lightsInstant).toBe(false);
    });
  });

  describe("Switch the Question", () => {
    const LIFELINE = "switch-the-question";
    // Question 8 on screen with its answers up, and the lifeline in play.
    const ready = () => {
      setFallbackStack(bobHouse);
      give(LIFELINE);
      state.game.correctAnswers = 7;
      state.presentation.lights = "round-2";
      run(); // fire
      showAllAnswers();
    };

    it("needs to be enabled and have a fallback question", () => {
      ready();
      expect(lifelinePlayable(LIFELINE)).toBe(true);
      setLifelineEnabled(LIFELINE, false);
      expect(lifelinePlayable(LIFELINE)).toBe(false);
      setLifelineEnabled(LIFELINE, true);
      state.fallbackStack[7].text = " ";
      expect(lifelinePlayable(LIFELINE)).toBe(false);
      useSwitchTheQuestion("switch-the-question");
      expect(state.question.switchPhase).toBeNull();
      newGame();
      expect(inGame()).toContain(LIFELINE);
      expect(state.fallbackStack).toHaveLength(15);
    });

    it("only takes a fallback stack as long as the current one, and drops it when that changes", () => {
      expect(setFallbackStack(bobHouse.slice(0, 12))).toBe(false);
      expect(state.fallbackStack).toEqual([]);
      expect(setFallbackStack(bobHouse)).toBe(true);
      loadQuestionStack(snapshot().questionStack.slice(0, 12));
      expect(state.fallbackStack).toEqual([]);
    });

    it("changes format along with the current stack", () => {
      setFallbackStack(bobHouse, "Bob House");
      setFormat(12);
      expect(state.fallbackStack.map((question) => question.text)).toEqual(
        [bobHouse[0], ...bobHouse.slice(4)].map((question) => question.text),
      );
      expect(state.fallbackStackName).toBe("Bob House");
      expect(alternatesMissing()).toBe(0);
      setFormat(15);
      expect(alternatesMissing()).toBe(3);
    });

    it("can be given just the one question, written in the app", () => {
      ready();
      clearFallbackStack();
      expect(editableStack("fallbackStack")).toHaveLength(15);
      expect(state.fallbackStack).toEqual([]);
      expect(lifelinePlayable(LIFELINE)).toBe(false);
      expect(switchShort.value).toBe(true);
      updateQuestion(7, bobHouse[7], "fallbackStack");
      expect(state.fallbackStack.map((question) => !!question.text)).toEqual(bobHouse.map((_, index) => index === 7));
      expect(lifelinePlayable(LIFELINE)).toBe(true);
      // The rest were left out on purpose, until the one there is has gone by.
      expect(switchShort.value).toBe(false);
      state.game.correctAnswers = 8;
      expect(switchShort.value).toBe(true);
    });

    it("won't switch to the same question", () => {
      ready();
      setFallbackStack(snapshot().questionStack);
      expect(lifelinePlayable(LIFELINE)).toBe(false);
      // Only the questions still to come matter.
      expect(alternatesMissing()).toBe(8);
    });

    it("lets its questions be moved and edited, on screen too", () => {
      ready();
      moveQuestion(8, -1, "fallbackStack");
      expect(state.fallbackStack[7].text).toBe(bobHouse[8].text);
      expect(state.questionStack[7].text).not.toBe(bobHouse[8].text);
      useSwitchTheQuestion("switch-the-question");
      run();
      run();
      updateQuestion(7, { ...snapshot().fallbackStack[7], text: "Fixed", value: 1 }, "fallbackStack");
      expect(state.question.question).toMatchObject({ text: "Fixed", value: state.questionStack[7].value });
    });

    it("reveals the old answer, then brings in the alternate for the same value", () => {
      ready();
      state.questionStack[7].value = state.question.question!.value = 7777;
      useFiftyFifty("fifty-fifty");
      useSwitchTheQuestion("switch-the-question");
      expect(nextStep.value.label).toBe("Reveal the old answer");
      // Nothing else can happen to the old question.
      expect(answersLockable.value).toBe(false);
      lockAnswer("A");
      walkAway();
      revealCorrectAnswer();
      expect(state.question).toMatchObject({ lockedAnswer: null, walkedAway: false, answerRevealed: false });
      run();
      expect(state.question.switchPhase).toBe("revealed");
      expect(nextStep.value.label).toBe("Bring in the new question");
      run();
      expect(state.question.question).toMatchObject({ text: bobHouse[7].text, number: 8, value: 7777 });
      // The 50:50 went with the old question.
      expect(nextStep.value.label).toBe("Show answer A");
      expect(state.game.correctAnswers).toBe(7);

      // An edit to the stack's own question leaves the alternate on screen.
      updateQuestion(7, { ...snapshot().questionStack[7], text: "Edited", value: 8000 });
      expect(state.question.question).toMatchObject({ text: bobHouse[7].text, value: 8000 });

      // Given back, it still can't be played on its own alternate.
      toggleLifeline(LIFELINE);
      expect(lifelinePlayable(LIFELINE)).toBe(false);

      showAllAnswers();
      lockAnswer(bobHouse[7].correctAnswer);
      expect(state.question.switchPhase).toBe("switched");
      run();
      expect(state.game.correctAnswers).toBe(8);
    });

    it("can be taken back until the new question is in", () => {
      ready();
      useSwitchTheQuestion("switch-the-question");
      toggleLifeline(LIFELINE);
      expect(state.question.switchPhase).toBeNull();
      expect(lifelinePlayable(LIFELINE)).toBe(true);
    });

    it("ends a vote or a call still under way, and plays its own music until the new question", () => {
      vi.useFakeTimers();
      ready();
      const sounds: string[] = [];
      const stop = onGameEvent((event) => {
        if (event.type === "sfx") sounds.push("cue" in event ? `${event.action} ${event.cue}` : event.action);
      });
      usePhoneAFriend("phone-a-friend");
      startPhoneAFriendCountdown();
      useAskTheAudience("ask-the-audience");
      startVoting();
      sounds.length = 0;
      useSwitchTheQuestion("switch-the-question");
      vi.advanceTimersByTime(60_000);
      run();
      run();
      stop();
      vi.useRealTimers();
      expect(sounds).toEqual([
        "play lifelines:switch-the-question:start",
        "sting lifelines:switch-the-question:reveal",
        "resume-bed lifelines:switch-the-question:new-question",
      ]);
      expect(state.presentation.lights).toBe("round-2");
      expect(state.askTheAudience.voting).toBe(false);
    });

    it("pings once it has joined the money tree, unless it has left again", () => {
      vi.useFakeTimers();
      const pings: string[] = [];
      const stop = onGameEvent((event) => {
        if (event.type === "ping-lifeline") pings.push(event.id);
      });
      give(LIFELINE, { held: true });
      setLifelineEnabled(LIFELINE, true);
      expect(pings).toEqual([]);
      vi.advanceTimersByTime(1500);
      expect(pings).toEqual([LIFELINE]);
      setLifelineEnabled(LIFELINE, false);
      setLifelineEnabled(LIFELINE, true);
      setLifelineEnabled(LIFELINE, false);
      vi.advanceTimersByTime(1500);
      expect(pings).toEqual([LIFELINE]);
      stop();
      vi.useRealTimers();
    });
  });

  describe("loading questions", () => {
    it("can start from blank, and won't put a blank question on air", () => {
      const values = state.questionStack.map((question) => question.value);
      loadQuestionStack(blankStack(), "");
      expect(state.questionStack.map((question) => question.value)).toEqual(values);
      expect(state.questionStack.filter((question) => question.safety).map((question) => question.number)).toEqual(
        bobHouse.filter((question) => question.safety).map((question) => question.number),
      );
      expect(nextStep.value.label).toBe("Write question 1");
      updateQuestion(0, bobHouse[0]);
      expect(nextStep.value.label).toBe("Lights down");
    });

    it("keeps what was set up when no game is under way", () => {
      give("switch-the-question", { held: true });
      setLifelineEnabled("switch-the-question", true);
      loadQuestionStack(kevinSmith, "Kevin Smith");
      expect(state.questionStackName).toBe("Kevin Smith");
      expect(inGame()).toContain("switch-the-question");
    });

    it("starts over completely when one is", () => {
      run(); // lights down
      run(); // fire
      const sounds: string[] = [];
      const stop = onGameEvent((event) => event.type === "sfx" && sounds.push(event.action));
      loadQuestionStack(kevinSmith);
      stop();
      expect(state.question.question).toBeNull();
      expect(state.presentation.lights).toBe("up");
      expect(sounds).toEqual(["stop"]);
    });
  });

  describe("Ask the Host", () => {
    const LIFELINE = "ask-the-host";
    let sounds: string[] = [];
    const ready = () => {
      give(LIFELINE);
      state.game.correctAnswers = 7;
      state.presentation.lights = "round-2";
      run(); // fire
      showAllAnswers();
      sounds = [];
    };
    beforeEach(() =>
      onGameEvent((event) => {
        if (event.type === "sfx") sounds.push("cue" in event ? `${event.action} ${event.cue}` : event.action);
      }),
    );

    it("has the floor until the host's final answer, then the think music comes back", () => {
      ready();
      expect(lifelinePlayable(LIFELINE)).toBe(true);
      useAskTheHost("ask-the-host");
      expect(state.presentation.askingHost).toBe(true);
      expect(state.presentation.lights).toBe("round-2");
      expect(lifelinePlayable("fifty-fifty")).toBe(false);
      lockAnswer("A");
      walkAway();
      expect(state.question.lockedAnswer).toBeNull();
      expect(state.question.walkedAway).toBe(false);
      expect(nextStep.value.label).toBe("Host's final answer");
      run();
      expect(state.presentation.askingHost).toBe(false);
      expect(sounds).toEqual(["play lifelines:ask-the-host:start", "resume-bed lifelines:ask-the-host:end"]);
      expect(lifelinePlayable(LIFELINE)).toBe(false);
      expect(answersLockable.value).toBe(true);
    });

    it("keeps the host from the answer until the reveal, and only on that question", () => {
      ready();
      give("switch-the-question");
      setFallbackStack(bobHouse);
      expect(hostAwaitsAnswer(state.question)).toBe(false);
      useAskTheHost(LIFELINE);
      run(); // the host's final answer
      lockAnswer("A");
      expect(hostAwaitsAnswer(state.question)).toBe(true);
      unlockAnswer();
      useSwitchTheQuestion("switch-the-question");
      expect(hostAwaitsAnswer(state.question)).toBe(true);
      run(); // the old answer is revealed
      expect(hostAwaitsAnswer(state.question)).toBe(false);
      run(); // the new question, which the host wasn't asked
      showAllAnswers();
      lockAnswer("A");
      expect(hostAwaitsAnswer(state.question)).toBe(false);
    });

    it("waits for an audience vote to finish", () => {
      ready();
      useAskTheAudience("ask-the-audience");
      expect(lifelinePlayable(LIFELINE)).toBe(false);
      startVoting();
      expect(lifelinePlayable(LIFELINE)).toBe(false);
      revealResults({ A: 1, B: 2, C: 3, D: 4 });
      expect(lifelinePlayable(LIFELINE)).toBe(true);
    });

    it("turns the lights off the host when given back, taken out or pulled", () => {
      const ways = [() => toggleLifeline(LIFELINE), () => setLifelineEnabled(LIFELINE, false), pullQuestion];
      for (const cancel of ways) {
        Object.assign(state, defaultSnapshot());
        ready();
        useAskTheHost("ask-the-host");
        sounds = [];
        cancel();
        expect(state.presentation.askingHost).toBe(false);
        expect(sounds).toEqual(["stop", "resume-bed"]);
      }
    });
  });

  describe("Double Dip", () => {
    const LIFELINE = "double-dip";
    let sounds: string[] = [];
    // On screen with its answers up, and the lifeline played.
    const ready = (number = 8) => {
      give(LIFELINE);
      state.game.correctAnswers = number - 1;
      state.presentation.lights = number > 5 ? "round-2" : "round-1";
      run(); // fire
      showAllAnswers();
      sounds = [];
      useDoubleDip(LIFELINE);
    };
    const right = () => state.question.question!.correctAnswer;
    const wrong = () => (["A", "B", "C", "D"] as const).filter((letter) => letter !== right());
    beforeEach(() =>
      onGameEvent((event) => {
        if (event.type !== "sfx") return;
        const from = "from" in event && event.from ? ` from ${event.from}` : "";
        sounds.push(("cue" in event ? `${event.action} ${event.cue}` : event.action) + from);
      }),
    );

    it("lets a wrong first answer go, and ends the question on the second", () => {
      ready();
      expect(nextStep.value.label).toBe("Waiting for the first answer");
      const [first, second] = wrong();
      lockAnswer(first);
      run(); // reveal
      expect(state.question).toMatchObject({ doubleDip: { wrongAnswer: first }, lockedAnswer: null, answerRevealed: false });
      expect(state.question.answerVisibility[first]).toBe(false);
      expect(state.game.over).toBe(false);
      expect(state.presentation.lights).toBe("round-2");
      expect(nextStep.value.label).toBe("Waiting for the second answer");
      // It is out of the running.
      toggleAnswerVisibility(first);
      lockAnswer(first);
      expect(state.question.answerVisibility[first]).toBe(false);
      expect(state.question.lockedAnswer).toBeNull();
      lockAnswer(second);
      run(); // reveal
      expect(state.question.answerRevealed).toBe(true);
      expect(state.game.over).toBe(true);
      expect(sounds).toEqual([
        "play lifelines:double-dip:start",
        "play lifelines:double-dip:first-final",
        "play lifelines:double-dip:first-wrong",
        "play lifelines:double-dip:second-final",
        "play wrong-answer:8",
      ]);
    });

    it("wins on either answer", () => {
      for (const misses of [0, 1]) {
        Object.assign(state, defaultSnapshot());
        ready();
        for (const letter of [...wrong().slice(0, misses), right()]) {
          lockAnswer(letter);
          run();
        }
        expect(state.game.correctAnswers).toBe(8);
        expect(sounds.at(-1)).toBe("play correct-answer:8");
      }
    });

    it("brings back the bed round 1's questions share", () => {
      ready(3);
      lockAnswer(right());
      run();
      expect(sounds.at(-1)).toBe("resume-bed correct-answer:3");
    });

    it("is played out: no walking away, and no other lifeline", () => {
      ready();
      walkAway();
      expect(state.question.walkedAway).toBe(false);
      for (const id of inGame()) expect(lifelinePlayable(id)).toBe(false);
    });

    it("can follow 50:50, leaving only the right answer after a miss", () => {
      give(LIFELINE);
      state.game.correctAnswers = 7;
      state.presentation.lights = "round-2";
      run(); // fire
      showAllAnswers();
      useFiftyFifty("fifty-fifty");
      expect(lifelinePlayable(LIFELINE)).toBe(true);
      useDoubleDip(LIFELINE);
      lockAnswer(wrong().find((letter) => state.question.answerVisibility[letter])!);
      run();
      const shown = Object.entries(state.question.answerVisibility).filter(([, visible]) => visible);
      expect(shown).toEqual([[right(), true]]);
      expect(nextStep.value.run).toBeUndefined();
    });

    it("goes back to its bed, past the opening, when an answer is unlocked", () => {
      ready();
      lockAnswer("A");
      unlockAnswer();
      expect(sounds.at(-1)).toBe("play lifelines:double-dip:start from 21");
      lockAnswer(wrong()[0]);
      run();
      lockAnswer(right());
      unlockAnswer();
      expect(sounds.at(-1)).toBe("play lifelines:double-dip:first-wrong from 22.5");
    });

    it("can't be given back until its question is over", () => {
      ready();
      const commits = () => {
        const before = [...sounds];
        toggleLifeline(LIFELINE);
        expect(state.game.lifelinesUsed).toContain(LIFELINE);
        setLifelineEnabled(LIFELINE, false);
        setLifelineEnabled(LIFELINE, true);
        expect(state.question.doubleDip).not.toBeNull();
        expect(sounds).toEqual(before);
        walkAway();
        expect(state.question.walkedAway).toBe(false);
        for (const id of inGame()) expect(lifelinePlayable(id)).toBe(false);
      };
      commits();
      lockAnswer(wrong()[0]);
      commits();
      run(); // reveal
      commits();
      lockAnswer(right());
      run();
      toggleLifeline(LIFELINE);
      expect(state.game.lifelinesUsed).not.toContain(LIFELINE);
    });

    it("waits for an audience vote to finish", () => {
      give(LIFELINE);
      state.game.correctAnswers = 7;
      state.presentation.lights = "round-2";
      run();
      showAllAnswers();
      useAskTheAudience("ask-the-audience");
      useDoubleDip(LIFELINE);
      expect(state.question.doubleDip).toBeNull();
    });
  });

  it("pings the lifelines in the game at rising pitches, with no step missing", () => {
    const cues: string[] = [];
    const stop = onGameEvent((event) => event.type === "sfx" && "cue" in event && cues.push(event.cue!));
    const pingAll = () => {
      cues.length = 0;
      state.settings.lifelines.forEach(({ id }) => pingLifeline(id));
      return cues.map((cue) => cue.replace("lifeline-pings:", ""));
    };
    give("ask-the-host", { held: true });
    give("phone-a-friend", { id: "second-phone" });
    expect(pingAll()).toEqual(["1", "2", "3", "4"]);
    pingLifeline("second-phone");
    expect(cues.at(-1)).toBe("lifeline-pings:4");
    setLifelineEnabled("ask-the-host", true);
    expect(pingAll()).toEqual(["1", "2", "3", "4", "5"]);
    // A used one keeps its place.
    toggleLifeline("fifty-fifty");
    pingLifeline("phone-a-friend");
    expect(cues.at(-1)).toBe("lifeline-pings:2");
    stop();
  });

  describe("the show's lifelines", () => {
    const kinds = () => state.settings.lifelines.map(({ kind }) => kind);
    const question = () => {
      state.game.correctAnswers = 7;
      state.presentation.lights = "round-2";
      run();
      showAllAnswers();
    };

    it("are the classic three until the host says otherwise", () => {
      expect(kinds()).toEqual(["fifty-fifty", "phone-a-friend", "ask-the-audience"]);
      expect(inGame()).toHaveLength(3);
    });

    it("are whichever the host picks, in their order, up to five", () => {
      state.settings.lifelines.map(({ id }) => id).forEach(removeLifeline);
      expect(availableLifelines.value).toEqual([]);
      for (let i = 0; i < 3; i++) addLifeline("phone-a-friend");
      addLifeline("switch-the-question");
      addLifeline("fifty-fifty");
      addLifeline("ask-the-host");
      expect(kinds()).toEqual(["phone-a-friend", "phone-a-friend", "phone-a-friend", "switch-the-question", "fifty-fifty"]);
      expect(new Set(inGame()).size).toBe(5);
      expect(availableLifelines.value.slice(0, 4).map(({ label }) => label)).toEqual([
        "Phone-a-Friend 1",
        "Phone-a-Friend 2",
        "Phone-a-Friend 3",
        "Switch the Question",
      ]);
      moveLifeline(state.settings.lifelines[4].id, -4);
      expect(kinds()[0]).toBe("fifty-fifty");
      moveLifeline(state.settings.lifelines[0].id, -1);
      expect(kinds()[0]).toBe("fifty-fifty");
      newGame();
      expect(inGame()).toHaveLength(5);
    });

    it("start in the game unless held, and wait for the host during one", () => {
      setLifelineHeld("phone-a-friend", true);
      expect(inGame()).toEqual(["fifty-fifty", "ask-the-audience"]);
      setLifelineEnabled("phone-a-friend", true);
      expect(inGame()).toHaveLength(3);
      newGame();
      expect(inGame()).toHaveLength(2);
      run(); // lights down: the game is under way
      addLifeline("fifty-fifty");
      setLifelineHeld("phone-a-friend", false);
      expect(inGame()).toHaveLength(2);
      newGame();
      expect(inGame()).toHaveLength(4);
    });

    it("are each used on their own", () => {
      give("phone-a-friend", { id: "second-phone" });
      question();
      usePhoneAFriend("phone-a-friend");
      expect(state.game.lifelinesUsed).toEqual(["phone-a-friend"]);
      // The next call waits until this one is over.
      expect(lifelinePlayable("second-phone")).toBe(false);
      startPhoneAFriendCountdown();
      expect(lifelinePlayable("second-phone")).toBe(false);
      endPhoneAFriendEarly();
      expect(lifelinePlayable("second-phone")).toBe(true);
      usePhoneAFriend("second-phone");
      expect(state.presentation.phoneAFriend).toEqual({ startedAt: null, endedEarly: false });
      expect(state.game.lifelinesUsed).toEqual(["phone-a-friend", "second-phone"]);
    });

    it("let the next call be made once the clock runs out", () => {
      vi.useFakeTimers();
      give("phone-a-friend", { id: "second-phone" });
      question();
      usePhoneAFriend("phone-a-friend");
      startPhoneAFriendCountdown();
      vi.advanceTimersByTime(31000);
      expect(lifelinePlayable("second-phone")).toBe(false);
      vi.advanceTimersByTime(1000);
      expect(lifelinePlayable("second-phone")).toBe(true);
      vi.useRealTimers();
    });

    it("take a fresh vote each time the audience is asked", () => {
      give("ask-the-audience", { id: "second-vote" });
      question();
      useAskTheAudience("ask-the-audience");
      expect(lifelinePlayable("second-vote")).toBe(false);
      startVoting();
      revealResults({ A: 1, B: 0, C: 0, D: 0 });
      useAskTheAudience("second-vote");
      expect(state.askTheAudience).toMatchObject({ resultsRevealed: false, graphRevealed: false, roomCodeRevealed: true });
      startVoting();
      revealResults({ A: 0, B: 1, C: 0, D: 0 });
      expect(state.askTheAudience.results.B).toBe(1);
      expect(state.presentation.lights).toBe("round-2");
    });

    it("only cancel the one in play when one is given back", () => {
      give("ask-the-host");
      give("ask-the-host", { id: "second-host" });
      question();
      useAskTheHost("ask-the-host");
      run(); // the host's final answer
      useAskTheHost("second-host");
      toggleLifeline("ask-the-host");
      expect(state.presentation.askingHost).toBe(true);
      removeLifeline("second-host");
      expect(state.presentation.askingHost).toBe(false);
    });

    it("play 50:50 once to a question, with all four answers up", () => {
      give("fifty-fifty", { id: "second-fifty" });
      give("switch-the-question");
      setFallbackStack(bobHouse);
      state.game.correctAnswers = 7;
      state.presentation.lights = "round-2";
      run(); // fire
      run(); // answer A
      expect(lifelinePlayable("fifty-fifty")).toBe(false);
      useFiftyFifty("fifty-fifty");
      expect(state.game.lifelinesUsed).toEqual([]);
      showAllAnswers();
      useFiftyFifty("fifty-fifty");
      expect(lifelinePlayable("second-fifty")).toBe(false);
      // Not even with the answers it removed put back.
      showAllAnswers();
      expect(lifelinePlayable("second-fifty")).toBe(false);
      // The question switched in can have one of its own.
      useSwitchTheQuestion("switch-the-question");
      run();
      run();
      expect(lifelinePlayable("second-fifty")).toBe(false);
      showAllAnswers();
      expect(lifelinePlayable("second-fifty")).toBe(true);
    });

    it("carry over from a game saved with one of each at most", () => {
      const { settings, game, question: onScreen, ...rest } = defaultSnapshot();
      const { lifelines: _, ...oldSettings } = settings;
      const loaded = withDefaults({
        ...rest,
        settings: {
          ...oldSettings,
          lifelinesAvailable: { "fifty-fifty": true, "phone-a-friend": false, "ask-the-audience": true, "switch-the-question": true },
        },
        game: {
          correctAnswers: 3,
          contestant: "Kim",
          over: false,
          lifelines: { "fifty-fifty": false, "phone-a-friend": true, "ask-the-audience": true, "switch-the-question": true },
          lifelinesEnabled: { "fifty-fifty": true, "phone-a-friend": false, "ask-the-audience": true, "switch-the-question": false },
        },
        question: { ...onScreen, lifelinesUsed: ["fifty-fifty"] },
      } as never);
      expect(lifelinesInGame(loaded)).toEqual([
        { id: "fifty-fifty", kind: "fifty-fifty", used: true },
        { id: "ask-the-audience", kind: "ask-the-audience", used: false },
      ]);
      expect(loaded.settings.lifelines.at(-1)).toEqual({ id: "switch-the-question", kind: "switch-the-question", held: true });
      expect(loaded.question.lifelinesUsed).toEqual([{ id: "fifty-fifty", kind: "fifty-fifty" }]);
      expect(loaded.game).toMatchObject({ correctAnswers: 3, contestant: "Kim" });
      expect(loaded.game).not.toHaveProperty("lifelinesEnabled");
      // Saved and loaded again, it stays as it is.
      expect(withDefaults(structuredClone(loaded)).settings).toEqual(loaded.settings);
    });
  });

  it("pulls a question to fire it again, with the think music back if it had gone", () => {
    state.game.correctAnswers = 7;
    state.presentation.lights = "round-2";
    run();
    const sounds: string[] = [];
    const stop = onGameEvent((event) => event.type === "sfx" && sounds.push(event.action));
    pullQuestion();
    expect(sounds).toEqual([]);
    expect(nextStep.value.label).toBe("Fire question 8");
    run();
    useAskTheAudience("ask-the-audience");
    sounds.length = 0;
    pullQuestion();
    stop();
    expect(sounds).toEqual(["stop", "resume-bed"]);
    expect(state.presentation.lights).toBe("round-2");
    expect(state.askTheAudience.roomCodeRevealed).toBe(false);
    expect(state.game.lifelinesUsed).toContain("ask-the-audience");
  });

  it("lets a lifeline be reinstated and played again during a question", () => {
    state.presentation.lights = "round-1";
    run();
    useAskTheAudience("ask-the-audience");
    expect(state.game.lifelinesUsed).toContain("ask-the-audience");
    toggleLifeline("ask-the-audience");
    expect(state.game.lifelinesUsed).not.toContain("ask-the-audience");
    expect(state.question.lifelinesUsed).toEqual([]);
    useAskTheAudience("ask-the-audience");
    expect(state.question.lifelinesUsed.map(({ id }) => id)).toEqual(["ask-the-audience"]);
  });
});
