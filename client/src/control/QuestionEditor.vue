<script setup lang="ts">
import { computed, ref, toRaw, watch } from "vue";
import { useI18n } from "vue-i18n";
import { OPTION_LETTERS, type OptionLetter, type Question } from "@/types";
import { state } from "@/state/store";

// The form for one question. It edits a copy and hands it back on save.
const { t } = useI18n();
const props = defineProps<{ question: Question; title: string; hideValue?: boolean; hasNext?: boolean }>();
const emit = defineEmits<{ save: [question: Question, next: boolean]; cancel: [] }>();

const draft = ref<Question>(structuredClone(toRaw(props.question)));
// The value is typed as a plain number; the label says what it's in.
const valueLabel = computed(() => {
  const symbol = state.settings.currencySymbol.trim();
  return symbol ? t("editor.value", { symbol }) : t("editor.valueBare");
});

// 50:50 leaves the correct answer and one wrong one, so the two can't match.
const fiftyFiftyChoices = computed(() => OPTION_LETTERS.filter((letter) => letter !== draft.value.correctAnswer));
watch(
  () => draft.value.correctAnswer,
  (correct) => {
    if (draft.value.fiftyFifty === correct) draft.value.fiftyFifty = "";
  },
);

// An empty answer means 50:50 picks a wrong one at random when it's played.
const RANDOM = "random";
const fiftyFiftyItems = computed(() => [
  { label: t("editor.randomWrong"), value: RANDOM },
  ...letterItems(fiftyFiftyChoices.value),
]);
const fiftyFiftyModel = computed({
  get: () => draft.value.fiftyFifty || RANDOM,
  set: (value: string) => (draft.value.fiftyFifty = value === RANDOM ? "" : (value as OptionLetter)),
});

const problems = computed(() => {
  const found: string[] = [];
  if (!draft.value.text.trim()) found.push(t("common.needsText"));
  const blank = OPTION_LETTERS.filter((letter) => !draft.value.answers[letter].trim());
  if (blank.length) found.push(t("common.answersEmpty", { letters: blank.join(", ") }, blank.length));
  if (!Number.isFinite(draft.value.value) || draft.value.value < 0) found.push(t("editor.valueInvalid"));
  return found;
});

const letterItems = (letters: readonly OptionLetter[]) =>
  letters.map((letter) => ({ label: `${letter}: ${draft.value.answers[letter] || "…"}`, value: letter }));

function save(next = false) {
  if (problems.value.length) return;
  const question = draft.value;
  emit("save", {
    ...question,
    text: question.text.trim(),
    answers: Object.fromEntries(OPTION_LETTERS.map((letter) => [letter, question.answers[letter].trim()])) as Question["answers"],
  }, next);
}
</script>

<template>
  <!-- A stray click outside mustn't lose what has been written. -->
  <UModal :open="true" :dismissible="false" :title="title" :ui="{ content: 'max-w-2xl' }" @update:open="(open) => !open && emit('cancel')">
    <template #body>
      <form class="space-y-4" data-testid="question-editor" @submit.prevent="save()">
        <div v-if="!hideValue" class="flex items-end gap-4">
          <UFormField :label="valueLabel" class="w-48">
            <UInputNumber
              v-model="draft.value"
              :min="0"
              :step="100"
              :step-snapping="false"
              :format-options="{ minimumFractionDigits: 0, maximumFractionDigits: 2 }"
              data-testid="edit-value"
            />
          </UFormField>
        </div>

        <UFormField :label="t('common.question')" :help="t('editor.questionBreakHint')">
          <UTextarea v-model="draft.text" :rows="2" autoresize class="w-full" data-testid="edit-text" />
        </UFormField>

        <div class="grid grid-cols-2 gap-3">
          <UFormField v-for="letter in OPTION_LETTERS" :key="letter" :label="t('common.answerLetter', { letter })">
            <UInput v-model="draft.answers[letter]" class="w-full" :data-testid="`edit-answer-${letter}`" />
          </UFormField>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <UFormField :label="t('editor.correct')">
            <USelect v-model="draft.correctAnswer" :items="letterItems(OPTION_LETTERS)" class="w-full" data-testid="edit-correct" />
          </UFormField>
          <UFormField :label="t('editor.fiftyKeeps')" :help="t('editor.fiftyHint')">
            <USelect v-model="fiftyFiftyModel" :items="fiftyFiftyItems" class="w-full" data-testid="edit-fifty" />
          </UFormField>
        </div>

        <UFormField :label="t('editor.questionNotes')" :help="t('editor.questionNotesHint')">
          <UTextarea v-model="draft.questionNote" :rows="2" autoresize class="w-full" />
        </UFormField>
        <UFormField :label="t('editor.answerNotes')" :help="t('editor.answerNotesHint')">
          <UTextarea v-model="draft.answerNote" :rows="2" autoresize class="w-full" />
        </UFormField>

        <UAlert v-if="problems.length" color="warning" variant="soft" icon="i-lucide-triangle-alert" :description="problems.join(' ')" />

        <div class="flex justify-end gap-2">
          <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="emit('cancel')" />
          <UButton
            v-if="hasNext"
            color="neutral"
            variant="outline"
            trailing-icon="i-lucide-arrow-right"
            :label="t('editor.saveNext')"
            :disabled="problems.length > 0"
            data-testid="edit-save-next"
            @click="save(true)"
          />
          <UButton type="submit" icon="i-lucide-check" :label="t('common.save')" :disabled="problems.length > 0" data-testid="edit-save" />
        </div>
      </form>
    </template>
  </UModal>
</template>
