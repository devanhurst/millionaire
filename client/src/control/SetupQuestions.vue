<script setup lang="ts">
import { computed, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { alternateProblem, editableStack, addLifeline, moveQuestion, updateQuestion } from "@/state/actions";
import { MAX_LIFELINES } from "@/lib/lifelines";
import { formatRung } from "@/lib/money";
import { plainQuestion } from "@/lib/questionText";
import type { Question } from "@/types";
import { hideCorrect } from "./useHideCorrect";
import { setupEditing, setupStack, writeQuestion } from "./useGameSetup";
import HelpTip from "./HelpTip.vue";
import QuestionEditor from "./QuestionEditor.vue";
import StackSlot from "./StackSlot.vue";
import ValueInput from "./ValueInput.vue";

// The questions the game draws on: the main stack and Switch the Question's,
// side by side, over a list of whichever is chosen.
const { t } = useI18n();

const SWITCH = "switch-the-question";
const switchUsed = computed(() => state.settings.lifelines.some(({ kind }) => kind === SWITCH));
watch(
  switchUsed,
  (used) => {
    if (!used) setupStack.value = "questionStack";
  },
  { immediate: true },
);

const full = computed(() => state.settings.lifelines.length >= MAX_LIFELINES);

function useSwitch() {
  addLifeline(SWITCH);
  setupStack.value = "fallbackStack";
}

const fallback = computed(() => setupStack.value === "fallbackStack");
const stacks = computed(() => [
  { label: t("setup.main"), value: "questionStack" },
  { label: t("setup.fallback"), value: "fallbackStack" },
]);

const questions = computed(() => editableStack(setupStack.value));
const loaded = computed(() => state[setupStack.value].length > 0);

// Listed top prize first, like the money ladder, so "up" means a later question.
const rows = computed(() => questions.value.map((question, index) => ({ question, index })).reverse());

const rung = (index: number) =>
  formatRung(state.questionStack[index]?.value ?? 0, index === state.questionStack.length - 1);

const editing = computed(() => {
  const index = setupEditing.value;
  const question = index === null ? undefined : questions.value[index];
  return index === null || !question ? null : { index, question };
});
const editorTitle = (index: number) =>
  fallback.value
    ? t("setup.fallbackTitle", { number: index + 1, value: rung(index) })
    : t("questions.questionTitle", { number: index + 1 });

function save(question: Question, next: boolean) {
  const index = setupEditing.value;
  if (index === null) return;
  updateQuestion(index, question, setupStack.value);
  setupEditing.value = next ? index + 1 : null;
}

onUnmounted(() => (setupEditing.value = null));

const rowMenu = (index: number) => [
  [
    {
      label: t("questions.moveUp"),
      icon: "i-lucide-arrow-up",
      disabled: !loaded.value || index === rows.value.length - 1,
      onSelect: () => moveQuestion(index, 1, setupStack.value),
    },
    {
      label: t("questions.moveDown"),
      icon: "i-lucide-arrow-down",
      disabled: !loaded.value || index === 0,
      onSelect: () => moveQuestion(index, -1, setupStack.value),
    },
  ],
];
</script>

<template>
  <div class="space-y-5">
    <div class="grid sm:grid-cols-2 gap-3">
      <StackSlot stack="questionStack" :selected="!fallback" @loaded="setupStack = 'questionStack'" />
      <section v-if="!switchUsed" class="rounded-lg border border-dashed border-default p-4 space-y-3 min-w-0" data-testid="switch-unused">
        <div>
          <h3 class="text-xs uppercase tracking-wider text-muted">{{ t("setup.fallback") }}</h3>
          <p class="text-sm text-muted">{{ t(full ? "setup.switchNoRoom" : "setup.switchUnused", { max: MAX_LIFELINES }) }}</p>
        </div>
        <UButton size="sm" color="neutral" variant="outline" icon="i-lucide-circle-plus" :disabled="full" :label="t('setup.useSwitch')" data-testid="use-switch" @click="useSwitch()" />
      </section>
      <StackSlot v-else stack="fallbackStack" :selected="fallback" @loaded="setupStack = 'fallbackStack'" @write="writeQuestion('fallbackStack')" />
    </div>

    <section class="space-y-2">
      <div class="flex items-center gap-2">
        <UTabs v-if="switchUsed" v-model="setupStack" :items="stacks" :content="false" size="sm" color="neutral" class="w-fit" data-testid="setup-stack" />
        <h3 v-else class="text-sm font-semibold">{{ t("setup.main") }}</h3>
        <HelpTip :text="t(fallback ? 'setup.fallbackHint' : 'setup.mainHint')" />
      </div>

      <ol class="divide-y divide-default rounded-lg border border-default" :class="{ 'border-dashed': !loaded }">
        <li v-for="{ question, index } in rows" :key="index" class="flex items-center gap-3 px-3 py-1.5 text-sm" data-testid="stack-row">
          <span class="w-5 text-right font-show text-base" :class="state.questionStack[index]?.safety ? 'text-white' : 'text-locked'">
            {{ index + 1 }}
          </span>
          <span v-if="fallback" class="w-24 shrink-0 font-show text-base text-muted">{{ rung(index) }}</span>
          <ValueInput v-else :index="index" :value="question.value" class="!w-24 shrink-0" />
          <button type="button" class="flex-1 min-w-0 self-stretch text-left cursor-pointer" @click="setupEditing = index">
            <span v-if="question.text" class="block truncate" :title="plainQuestion(question.text)">{{ plainQuestion(question.text) }}</span>
            <span v-else class="block truncate italic" :class="fallback ? 'text-muted' : 'text-warning'">{{ t("questions.blank") }}</span>
            <span v-if="!hideCorrect && question.text" class="block text-xs text-muted truncate">
              {{ question.correctAnswer }}: {{ question.answers[question.correctAnswer] }}
            </span>
          </button>
          <UBadge
            v-if="fallback && alternateProblem(index) === 'same'"
            color="warning"
            variant="subtle"
            size="sm"
            :label="t('setup.sameAsMain')"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-pencil"
            :aria-label="t('common.editQuestion')"
            data-testid="edit-question"
            @click="setupEditing = index"
          />
          <UDropdownMenu :items="rowMenu(index)">
            <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-ellipsis-vertical" :aria-label="t('common.more')" />
          </UDropdownMenu>
        </li>
      </ol>
    </section>

    <QuestionEditor
      v-if="editing"
      :key="`${setupStack}-${editing.index}`"
      :question="editing.question"
      :hide-value="fallback"
      :has-next="editing.index < questions.length - 1"
      :title="editorTitle(editing.index)"
      @save="save"
      @cancel="setupEditing = null"
    />
  </div>
</template>
