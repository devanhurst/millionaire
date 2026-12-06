import { computed, ref } from "vue";
import { state, writerNow } from "@/state/store";
import { OPTION_LETTERS } from "@/types";
import { formatOrder } from "@/lib/fastestFinger";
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
          label: "A question is on the stage",
          detail: "Clear it from the game first",
          icon: "i-lucide-circle-slash",
          color: "neutral",
        };
      }
      const next = nextFastestFingerQuestion();
      if (!next) {
        return {
          label: "No Fastest Finger questions left",
          detail: "Load or add questions",
          icon: "i-lucide-file-question",
          color: "neutral",
        };
      }
      if (round.phase === "idle") {
        return {
          label: "Explain the rules",
          detail: "Music under the host, and how to join",
          icon: "i-lucide-book-open",
          color: "secondary",
          run: explainFastestFingerRules,
        };
      }
      return {
        label: "Show the question",
        detail: next.text,
        icon: "i-lucide-play",
        color: "primary",
        run: showFastestFingerQuestion,
      };
    }
    case "question":
      if (round.beatsStartedAt) {
        return { label: "Here come the answers…", icon: "i-lucide-loader", color: "neutral" };
      }
      return {
        label: "Show the answers",
        detail: "Three beats, then the keypads open",
        icon: "i-lucide-timer",
        color: "primary",
        run: startFastestFingerAnswers,
      };
    case "answering":
      return {
        label: "Time's up",
        detail: "Close the keypads early",
        icon: "i-lucide-alarm-clock-off",
        color: "secondary",
        run: () => closeFastestFingerAnswers(),
      };
    case "closed":
      return {
        label: "Bring in the order",
        detail: question ? formatOrder(question.order) : undefined,
        icon: "i-lucide-panel-right-open",
        color: "primary",
        run: showFastestFingerOrder,
      };
    case "order": {
      if (round.revealed < OPTION_LETTERS.length && question) {
        const letter = question.order[round.revealed];
        return {
          label: `Show ${ordinal(round.revealed + 1)}: ${letter}`,
          detail: question.answers[letter],
          icon: "i-lucide-list-ordered",
          color: "secondary",
          run: revealNextInOrder,
        };
      }
      return {
        label: "Show the contestants",
        detail: "Cut to the board",
        icon: "i-lucide-users",
        color: "primary",
        run: showFastestFingerBoard,
      };
    }
    case "board":
      return {
        label: "Who got it right?",
        detail: "Light up the correct answers",
        icon: "i-lucide-sparkles",
        color: "primary",
        run: revealFastestFingerResults,
      };
    case "results": {
      const result = fastestFingerOutcome();
      const winner = result.kind === "winner" ? round.players.find((player) => player.id === result.id) : null;
      return {
        label: winner ? `Finish: ${winner.name} to the hot seat` : "Finish the round",
        detail: winner ? "They leave the Fastest Finger contestants" : result.kind === "tie" ? "A tie: play another question" : "Nobody got it: play another question",
        icon: "i-lucide-check",
        color: winner ? "success" : "neutral",
        run: finishFastestFinger,
      };
    }
  }
});

const ordinal = (place: number) => ["first", "second", "third", "fourth"][place - 1];
