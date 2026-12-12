import { computed, ref } from "vue";
import { state, writerNow } from "@/state/store";
import { OPTION_LETTERS } from "@/types";
import { formatOrder } from "@/lib/fastestFinger";
import { translate } from "@/i18n";
import {
  closeFastestFingerAnswers,
  explainFastestFingerRules,
  fastestFingerOutcome,
  finishFastestFinger,
  nextFastestFingerQuestion,
  revealFastestFingerResults,
  revealNextInOrder,
  showFastestFingerBoard,
  showFastestFingerOrder,
  showFastestFingerQuestion,
  startFastestFingerAnswers,
} from "@/state/fastestFinger";
import type { Step } from "./useShowFlow";

// A clock for the countdown on the control page.
export const now = ref(writerNow());
setInterval(() => (now.value = writerNow()), 100);

export const secondsLeft = computed(() => {
  const { answersShownAt, timeLimit, phase } = state.fastestFinger;
  if (phase !== "answering" || answersShownAt === null) return null;
  return Math.max(0, timeLimit - (now.value - answersShownAt) / 1000);
});

// Something on the main game's stage keeps Fastest Finger from starting.
export const stageBusy = computed(() => !!state.question.question && state.fastestFinger.phase === "idle");

// The next step of the round, for the big button and the space bar.
export const fastestFingerStep = computed<Step>(() => {
  const round = state.fastestFinger;
  const question = round.question;

  switch (round.phase) {
    case "idle":
    case "rules": {
      if (stageBusy.value) {
        return {
          label: translate("flow.ff.busy"),
          detail: translate("flow.ff.busyDetail"),
          icon: "i-lucide-circle-slash",
          color: "neutral",
        };
      }
      const next = nextFastestFingerQuestion();
      if (!next) {
        return {
          label: translate("flow.ff.none"),
          detail: translate("flow.ff.noneDetail"),
          icon: "i-lucide-file-question",
          color: "neutral",
        };
      }
      if (round.phase === "idle") {
        return {
          label: translate("flow.ff.rules"),
          detail: translate("flow.ff.rulesDetail"),
          icon: "i-lucide-book-open",
          color: "secondary",
          run: explainFastestFingerRules,
        };
      }
      return {
        label: translate("flow.ff.showQuestion"),
        detail: next.text,
        icon: "i-lucide-play",
        color: "primary",
        run: showFastestFingerQuestion,
      };
    }
    case "question":
      if (round.beatsStartedAt) {
        return { label: translate("flow.ff.comingAnswers"), icon: "i-lucide-loader", color: "neutral" };
      }
      return {
        label: translate("flow.ff.showAnswers"),
        detail: translate("flow.ff.showAnswersDetail"),
        icon: "i-lucide-timer",
        color: "primary",
        run: startFastestFingerAnswers,
      };
    case "answering":
      return {
        label: translate("flow.ff.timesUp"),
        detail: translate("flow.ff.timesUpDetail"),
        icon: "i-lucide-alarm-clock-off",
        color: "secondary",
        run: () => closeFastestFingerAnswers(),
      };
    case "closed":
      return {
        label: translate("flow.ff.bringOrder"),
        detail: question ? formatOrder(question.order) : undefined,
        icon: "i-lucide-panel-right-open",
        color: "primary",
        run: showFastestFingerOrder,
      };
    case "order": {
      if (round.revealed < OPTION_LETTERS.length && question) {
        const letter = question.order[round.revealed];
        return {
          label: translate("flow.ff.showPlace", { place: ordinal(round.revealed + 1), letter }),
          detail: question.answers[letter],
          icon: "i-lucide-list-ordered",
          color: "secondary",
          run: revealNextInOrder,
        };
      }
      return {
        label: translate("flow.ff.showContestants"),
        detail: translate("flow.ff.showContestantsDetail"),
        icon: "i-lucide-users",
        color: "primary",
        run: showFastestFingerBoard,
      };
    }
    case "board":
      return {
        label: translate("flow.ff.whoRight"),
        detail: translate("flow.ff.whoRightDetail"),
        icon: "i-lucide-sparkles",
        color: "primary",
        run: revealFastestFingerResults,
      };
    case "results": {
      const result = fastestFingerOutcome();
      const winner = result.kind === "winner" ? round.players.find((player) => player.id === result.id) : null;
      return {
        label: winner ? translate("flow.ff.finishWinner", { name: winner.name }) : translate("flow.ff.finishRound"),
        detail: translate(winner ? "flow.ff.winnerDetail" : result.kind === "tie" ? "flow.ff.tieDetail" : "flow.ff.nobodyDetail"),
        icon: "i-lucide-check",
        color: winner ? "success" : "neutral",
        run: finishFastestFinger,
      };
    }
  }
});

const ordinal = (place: number) => translate(`flow.place.${place - 1}`);
