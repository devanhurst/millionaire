import { computed } from "vue";
import { state } from "@/state/store";
import { OPTION_LETTERS, type Lifeline, type OptionLetter } from "@/types";
import { formatMoney } from "@/lib/money";
import {
  climbMoneyTree,
  explainTheRules,
  finishRules,
  rulesAvailable,
  rulesSafeHavens,
  showRulesSafeHaven,
  fireNextQuestion,
  killQuestion,
  lightsDown,
  lightsDownPending,
  nextQuestion,
  prizeMoney,
  revealCorrectAnswer,
  showAnswer,
  showTotalPrize,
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

export const lifelineUsedThisQuestion = (lifeline: Lifeline) =>
  state.question.lifelinesUsed?.includes(lifeline) ?? false;

// The next answer to put on screen, in A–D order. None once 50:50 has picked
// which answers stay, or once every answer is up.
export const nextHiddenAnswer = computed<OptionLetter | null>(() => {
  const question = state.question;
  if (
    !question.question ||
    question.answerRevealed ||
    question.walkedAway ||
    lifelineUsedThisQuestion("fifty-fifty")
  ) {
    return null;
  }
  return OPTION_LETTERS.find((letter) => !question.answerVisibility[letter]) ?? null;
});

export const answersLockable = computed(
  () => !!state.question.question && !state.question.answerRevealed && !state.question.walkedAway,
);

export const lifelinesPlayable = computed(
  () => answersLockable.value && !state.question.lockedAnswer,
);

export const lifelinePlayable = (lifeline: Lifeline) =>
  lifelinesPlayable.value && state.game.lifelines[lifeline];

export const revealedCorrect = computed(
  () =>
    state.question.answerRevealed &&
    state.question.lockedAnswer === state.question.question?.correctAnswer,
);

const lightsDownStep = (): Step => {
  const upcoming = nextQuestion();
  return {
    label: "Lights down",
    detail: upcoming ? `Question ${upcoming.number} · ${formatMoney(upcoming.value)}` : undefined,
    icon: "i-lucide-lamp",
    color: "secondary",
    run: lightsDown,
  };
};

const CLEAR_STRAP: Step = {
  label: "Clear the money strap",
  detail: "Ready for the next question",
  icon: "i-lucide-arrow-right",
  color: "primary",
  run: killQuestion,
};

// After a correct answer short of the top prize, the money strap is up and the
// next question may want its lights down. The two are independent.
const strapAndLightsPending = computed(
  () => revealedCorrect.value && (state.question.question?.number ?? 0) < lastQuestionNumber(),
);

const EXPLAIN_RULES: Step = {
  label: "Explain the rules",
  detail: "Optional · starts the rules music",
  icon: "i-lucide-book-open",
  color: "secondary",
  run: explainTheRules,
};

// Explain the Rules, once started: climb the tree, show each safe haven, finish.
function rulesStep(): Step {
  const { climbStartedAt, safeHaven } = state.presentation.rules;
  const top = state.questionStack[state.questionStack.length - 1];
  if (climbStartedAt === null && safeHaven === null) {
    return {
      label: "Climb the money tree",
      detail: `${state.questionStack.length} questions away from ${formatMoney(top?.value ?? 0)}`,
      icon: "i-lucide-trending-up",
      color: "primary",
      run: climbMoneyTree,
    };
  }
  const haven = rulesSafeHavens().find((question) => question.number > (safeHaven ?? 0));
  if (haven) {
    return {
      label: `Safe haven: ${formatMoney(haven.value)}`,
      detail: `Question ${haven.number}`,
      icon: "i-lucide-shield-check",
      color: "primary",
      run: () => showRulesSafeHaven(haven.number),
    };
  }
  return {
    label: "Finish the rules",
    detail: "Clear the money tree",
    icon: "i-lucide-check",
    color: "primary",
    run: finishRules,
  };
}

const rulesActive = () => state.presentation.rules?.active && rulesAvailable();

// The other of those two, offered beside the next step so either can go first.
// Before question 1, the rules are offered beside lights down, and lights down
// stays beside them while they run.
export const alternateStep = computed<Step | null>(() => {
  if (strapAndLightsPending.value && lightsDownPending()) return CLEAR_STRAP;
  if (!rulesAvailable() || !lightsDownPending()) return null;
  return rulesActive() ? lightsDownStep() : EXPLAIN_RULES;
});

// The one thing the producer most likely does next, for the big button and the
// space bar. Everything else stays a click away.
export const nextStep = computed<Step>(() => {
  const { question: current, lockedAnswer, answerRevealed } = state.question;

  if (!current) {
    if (state.game.over) {
      return {
        label: "Game over",
        detail: "Start a new game from the menu",
        icon: "i-lucide-flag",
        color: "neutral",
      };
    }
    const next = nextQuestion();
    if (!next) {
      return {
        label: "No questions loaded",
        detail: "Load a question stack",
        icon: "i-lucide-file-question",
        color: "neutral",
      };
    }
    if (rulesActive()) return rulesStep();
    if (lightsDownPending()) return lightsDownStep();
    return {
      label: `Fire question ${next.number}`,
      detail: formatMoney(next.value),
      icon: "i-lucide-play",
      color: "primary",
      run: fireNextQuestion,
    };
  }

  if (!answerRevealed && state.question.walkedAway) {
    return {
      label: "Reveal the answer",
      detail: "Walked away · no sound",
      icon: "i-lucide-sparkles",
      color: "primary",
      run: revealCorrectAnswer,
    };
  }

  if (!answerRevealed) {
    const hidden = nextHiddenAnswer.value;
    if (hidden) {
      return {
        label: `Show answer ${hidden}`,
        detail: current.answers[hidden],
        icon: "i-lucide-eye",
        color: "secondary",
        run: () => showAnswer(hidden),
      };
    }
    if (!lockedAnswer) {
      return {
        label: "Waiting for a final answer",
        detail: "Click an answer or press A–D to lock it in",
        icon: "i-lucide-hourglass",
        color: "neutral",
      };
    }
    return {
      label: "Reveal the answer",
      detail: `${lockedAnswer} is locked in`,
      icon: "i-lucide-sparkles",
      color: "primary",
      run: revealCorrectAnswer,
    };
  }

  if (strapAndLightsPending.value) {
    // Both still to do: lights down leads, the strap is the alternate.
    return lightsDownPending() ? lightsDownStep() : CLEAR_STRAP;
  }

  if (!revealedCorrect.value && state.presentation.totalPrize === null) {
    return {
      label: "Total prize money",
      detail: formatMoney(prizeMoney()),
      icon: "i-lucide-banknote",
      color: "primary",
      run: showTotalPrize,
    };
  }

  return {
    label: "Clear the question",
    detail: revealedCorrect.value ? "Top prize won!" : "The game is over",
    icon: "i-lucide-x",
    color: "neutral",
    run: killQuestion,
  };
});
