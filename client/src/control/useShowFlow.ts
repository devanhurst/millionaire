import { computed } from "vue";
import { state } from "@/state/store";
import { OPTION_LETTERS, type Lifeline, type OptionLetter } from "@/types";
import { formatMoney } from "@/lib/money";
import { translate } from "@/i18n";
import { writeQuestion } from "./useGameSetup";
import { lifelinesInGame } from "@/lib/lifelines";
import { plainQuestion } from "@/lib/questionText";
import {
  alternateQuestion,
  endAskTheHost,
  explainTheRules,
  finishRules,
  rulesAvailable,
  stackPlayable,
  fireNextQuestion,
  fiftyFiftyReady,
  killQuestion,
  lifelineHolding,
  lifelineUsedThisQuestion,
  phoneCallOpen,
  voteFinished,
  voteOpen,
  lightsDown,
  lightsDownPending,
  nextQuestion,
  prizeMoney,
  revealCorrectAnswer,
  revealSwitchedAnswer,
  showAnswer,
  showTotalPrize,
  switchQuestion,
  switchingQuestion,
} from "@/state/actions";

export type StepColor = "primary" | "secondary" | "success" | "error" | "neutral";

export interface Step {
  label: string;
  detail?: string;
  icon: string;
  color: StepColor;
  run?: () => void;
}

const lastQuestionNumber = () => state.questionStack.length;

// The next answer to put on screen, in A–D order. None once 50:50 has picked
// which answers stay, or once every answer is up.
export const nextHiddenAnswer = computed<OptionLetter | null>(() => {
  const question = state.question;
  if (
    !question.question ||
    question.answerRevealed ||
    question.walkedAway ||
    switchingQuestion() ||
    lifelineUsedThisQuestion("fifty-fifty")
  ) {
    return null;
  }
  return OPTION_LETTERS.find((letter) => !question.answerVisibility[letter] && letter !== question.doubleDip?.wrongAnswer) ?? null;
});

// Still lockable after walking away, so the host can sample the guess.
export const answersLockable = computed(
  () => !!state.question.question && !state.question.answerRevealed && !lifelineHolding(),
);

// None once Double Dip is: the question is played out on its two answers.
export const lifelinesPlayable = computed(
  () => answersLockable.value && !state.question.lockedAnswer && !state.question.walkedAway && !state.question.doubleDip,
);

const KIND_PLAYABLE: Record<Lifeline, () => boolean> = {
  "fifty-fifty": fiftyFiftyReady,
  "phone-a-friend": () => !phoneCallOpen(),
  "ask-the-audience": () => !voteOpen(),
  "ask-the-host": voteFinished,
  // One switch to a question: the alternate has no alternate of its own.
  "switch-the-question": () => !state.question.switchPhase && !!alternateQuestion(),
  "double-dip": voteFinished,
};

export const lifelinePlayable = (id: string) => {
  const lifeline = lifelinesInGame(state).find((each) => each.id === id);
  return lifelinesPlayable.value && !!lifeline && !lifeline.used && KIND_PLAYABLE[lifeline.kind]();
};

export const revealedCorrect = computed(
  () =>
    state.question.answerRevealed &&
    !state.question.walkedAway &&
    state.question.lockedAnswer === state.question.question?.correctAnswer,
);

const lightsDownStep = (): Step => {
  const upcoming = nextQuestion();
  return {
    label: translate("flow.lightsDown"),
    detail: upcoming
      ? translate("flow.upcoming", { number: upcoming.number, value: formatMoney(upcoming.value) })
      : undefined,
    icon: "i-lucide-lamp",
    color: "secondary",
    run: lightsDown,
  };
};

const clearStrap = (): Step => ({
  label: translate("flow.clearStrap"),
  detail: translate("flow.clearStrapDetail"),
  icon: "i-lucide-arrow-right",
  color: "primary",
  run: killQuestion,
});

// After a correct answer short of the top prize, the money strap is up and the
// next question may want its lights down. The two are independent.
const strapAndLightsPending = computed(
  () => revealedCorrect.value && (state.question.question?.number ?? 0) < lastQuestionNumber(),
);

const explainRules = (): Step => ({
  label: translate("flow.explainRules"),
  detail: translate("flow.explainRulesDetail"),
  icon: "i-lucide-book-open",
  color: "secondary",
  run: explainTheRules,
});

const finishRulesStep = (): Step => ({
  label: translate("flow.finishRules"),
  detail: translate("flow.finishRulesDetail"),
  icon: "i-lucide-check",
  color: "primary",
  run: finishRules,
});

// While the rules are explained, the stage shows their controls, which play in
// any order. Lights down stays the next step and ends them.
export const rulesActive = computed(() => !!state.presentation.rules?.active && rulesAvailable());

// The other of those two, offered beside the next step so either can go first.
// Before question 1, the rules are offered beside lights down, and finishing
// them while they run.
export const alternateStep = computed<Step | null>(() => {
  if (strapAndLightsPending.value && lightsDownPending()) return clearStrap();
  if (!rulesAvailable() || !lightsDownPending()) return null;
  return rulesActive.value ? finishRulesStep() : explainRules();
});

// The one thing the producer most likely does next, for the big button and the
// space bar. Everything else stays a click away.
export const nextStep = computed<Step>(() => {
  const { question: current, lockedAnswer, answerRevealed } = state.question;

  if (!current) {
    if (state.game.over) {
      return {
        label: translate("flow.gameOver"),
        detail: translate("flow.gameOverDetail"),
        icon: "i-lucide-flag",
        color: "neutral",
      };
    }
    if (state.questionStack.length > 0 && !stackPlayable()) {
      return {
        label: translate("flow.badStack"),
        detail: translate("flow.badStackDetail", { count: state.questionStack.length }),
        icon: "i-lucide-list-x",
        color: "neutral",
      };
    }
    const next = nextQuestion();
    if (!next) {
      return {
        label: translate("flow.noQuestions"),
        detail: translate("flow.noQuestionsDetail"),
        icon: "i-lucide-file-question",
        color: "neutral",
      };
    }
    if (!next.text.trim()) {
      return {
        label: translate("flow.write", { number: next.number }),
        detail: translate("flow.writeDetail"),
        icon: "i-lucide-pencil",
        color: "neutral",
        run: () => writeQuestion("questionStack"),
      };
    }
    if (lightsDownPending()) return lightsDownStep();
    return {
      label: translate("flow.fire", { number: next.number }),
      detail: formatMoney(next.value),
      icon: "i-lucide-play",
      color: "primary",
      run: fireNextQuestion,
    };
  }

  if (state.question.switchPhase === "placed") {
    return {
      label: translate("flow.revealSwitched"),
      detail: translate("flow.revealSwitchedDetail"),
      icon: "i-lucide-sparkles",
      color: "primary",
      run: revealSwitchedAnswer,
    };
  }
  if (state.question.switchPhase === "revealed") {
    const alternate = alternateQuestion();
    return {
      label: translate("flow.switchQuestion"),
      detail: alternate ? plainQuestion(alternate.text) : translate("lifelines.status.no alternate"),
      icon: "i-lucide-refresh-cw",
      color: "primary",
      run: alternate ? switchQuestion : undefined,
    };
  }

  if (state.presentation.askingHost) {
    return {
      label: translate("flow.endAskHost"),
      detail: translate("flow.endAskHostDetail"),
      icon: "i-lucide-mic",
      color: "primary",
      run: endAskTheHost,
    };
  }

  if (!answerRevealed && state.question.walkedAway) {
    return {
      label: translate("flow.reveal"),
      detail: translate("flow.revealWalked"),
      icon: "i-lucide-sparkles",
      color: "primary",
      run: revealCorrectAnswer,
    };
  }

  if (!answerRevealed) {
    const hidden = nextHiddenAnswer.value;
    if (hidden) {
      return {
        label: translate("flow.showAnswer", { letter: hidden }),
        detail: current.answers[hidden],
        icon: "i-lucide-eye",
        color: "secondary",
        run: () => showAnswer(hidden),
      };
    }
    if (!lockedAnswer) {
      const { doubleDip } = state.question;
      const waiting = doubleDip ? (doubleDip.wrongAnswer ? "flow.waitingSecond" : "flow.waitingFirst") : "flow.waiting";
      return {
        label: translate(waiting),
        detail: translate("flow.waitingDetail"),
        icon: "i-lucide-hourglass",
        color: "neutral",
      };
    }
    return {
      label: translate("flow.reveal"),
      detail: translate("flow.locked", { letter: lockedAnswer }),
      icon: "i-lucide-sparkles",
      color: "primary",
      run: revealCorrectAnswer,
    };
  }

  if (strapAndLightsPending.value) {
    // Both still to do: lights down leads, the strap is the alternate.
    return lightsDownPending() ? lightsDownStep() : clearStrap();
  }

  if (!revealedCorrect.value && state.presentation.totalPrize === null) {
    return {
      label: translate("flow.totalPrize"),
      detail: formatMoney(prizeMoney()),
      icon: "i-lucide-banknote",
      color: "primary",
      run: showTotalPrize,
    };
  }

  return {
    label: translate("flow.clearQuestion"),
    detail: translate(revealedCorrect.value ? "flow.topPrize" : "flow.gameEnded"),
    icon: "i-lucide-x",
    color: "neutral",
    run: killQuestion,
  };
});
