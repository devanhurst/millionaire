import { computed, ref } from "vue";
import { state } from "@/state/store";
import { translate } from "@/i18n";
import { alternatesMissing, editableStack } from "@/state/actions";
import { lifelinesInGame } from "@/lib/lifelines";
import type { StackId } from "@/types";

// The Game setup panel: whether it's open, and what it shows. Shared, so that
// whatever finds something missing can open it at the right place.
export const setupOpen = ref(false);
export const setupTab = ref<"questions" | "settings">("questions");
export const setupStack = ref<StackId>("questionStack");

// The question open in the editor, by its place in setupStack.
export const setupEditing = ref<number | null>(null);

export function openSetup(stack: StackId = "questionStack") {
  setupTab.value = "questions";
  setupStack.value = stack;
  setupOpen.value = true;
}

// Opens the editor at the question on screen, or else the next one to play.
export function writeQuestion(stack: StackId) {
  openSetup(stack);
  const place = state.question.question ? state.question.question.number - 1 : state.game.correctAnswers;
  setupEditing.value = Math.min(place, editableStack(stack).length - 1);
}

// Whether Switch the Question is short of questions. A loaded set should cover
// every question to come; a set written in the app may be just the one or two
// the host wants, so it's only short once none of them can still be used.
export const switchShort = computed(() => {
  const missing = alternatesMissing();
  const toCome = state.questionStack.length - state.game.correctAnswers;
  return missing > 0 && (!!state.fallbackStackName || missing >= toCome);
});

const switchNeedsQuestions = computed(
  () =>
    !state.game.over &&
    lifelinesInGame(state).some(({ kind, used }) => kind === "switch-the-question" && !used) &&
    switchShort.value,
);

const mainBlank = computed(
  () => !state.game.over && state.questionStack.some((question, index) => index >= state.game.correctAnswers && !question.text.trim()),
);

// What Game setup has to warn about, and the set of questions to fix it in.
export const setupWarning = computed<{ stack: StackId; text: string } | null>(() => {
  if (mainBlank.value) return { stack: "questionStack", text: translate("setup.mainBlank") };
  if (switchNeedsQuestions.value) return { stack: "fallbackStack", text: translate("setup.switchNeedsQuestions") };
  return null;
});
