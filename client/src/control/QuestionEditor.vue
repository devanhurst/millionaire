<script setup lang="ts">
import { computed, ref, toRaw, watch } from "vue";
import { OPTION_LETTERS, type OptionLetter, type Question } from "@/types";
import { state } from "@/state/store";

// The form for one question. It edits a copy and hands it back on save.
const props = defineProps<{ question: Question; title: string }>();
const emit = defineEmits<{ save: [question: Question]; cancel: [] }>();

const draft = ref<Question>(structuredClone(toRaw(props.question)));
// The value is typed as a plain number; the label says what it's in.
const valueLabel = computed(() => {
  const symbol = state.settings.currencySymbol.trim();
  return symbol ? `Value (${symbol})` : "Value";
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
  { label: "Random wrong answer", value: RANDOM },
  ...letterItems(fiftyFiftyChoices.value),
]);
const fiftyFiftyModel = computed({
  get: () => draft.value.fiftyFifty || RANDOM,
  set: (value: string) => (draft.value.fiftyFifty = value === RANDOM ? "" : (value as OptionLetter)),
});

const problems = computed(() => {
  const found: string[] = [];
  if (!draft.value.text.trim()) found.push("The question needs some text.");
  const blank = OPTION_LETTERS.filter((letter) => !draft.value.answers[letter].trim());
  if (blank.length) found.push(`Answer ${blank.join(", ")} ${blank.length > 1 ? "are" : "is"} empty.`);
  if (!Number.isFinite(draft.value.value) || draft.value.value < 0) found.push("The value must be zero or more.");
  return found;
});

const letterItems = (letters: readonly OptionLetter[]) =>
  letters.map((letter) => ({ label: `${letter}: ${draft.value.answers[letter] || "…"}`, value: letter }));

function save() {
  if (problems.value.length) return;
  const question = draft.value;
  emit("save", {
    ...question,
    text: question.text.trim(),
    answers: Object.fromEntries(OPTION_LETTERS.map((letter) => [letter, question.answers[letter].trim()])) as Question["answers"],
  });
}
</script>

<template>
  <UModal :open="true" :title="title" :ui="{ content: 'max-w-2xl' }" @update:open="(open) => !open && emit('cancel')">
    <template #body>
      <form class="space-y-4" data-testid="question-editor" @submit.prevent="save">
        <div class="flex items-end gap-4">
          <UFormField :label="valueLabel" class="w-48">
            <UInputNumber
              v-model="draft.value"
              :min="0"
              :step="100"
              :format-options="{ maximumFractionDigits: 0 }"
              data-testid="edit-value"
            />
          </UFormField>
          <USwitch v-model="draft.safety" label="Safe haven" class="pb-2" />
        </div>

        <UFormField label="Question">
          <UTextarea v-model="draft.text" :rows="2" autoresize class="w-full" data-testid="edit-text" />
        </UFormField>

        <div class="grid grid-cols-2 gap-3">
          <UFormField v-for="letter in OPTION_LETTERS" :key="letter" :label="`Answer ${letter}`">
            <UInput v-model="draft.answers[letter]" class="w-full" :data-testid="`edit-answer-${letter}`" />
          </UFormField>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <UFormField label="Correct answer">
            <USelect v-model="draft.correctAnswer" :items="letterItems(OPTION_LETTERS)" class="w-full" data-testid="edit-correct" />
          </UFormField>
          <UFormField label="50:50 keeps" help="The wrong answer left beside the correct one. Random picks one when played.">
            <USelect v-model="fiftyFiftyModel" :items="fiftyFiftyItems" class="w-full" data-testid="edit-fifty" />
          </UFormField>
        </div>

        <UFormField label="Question notes" help="For the host. Shown before the reveal, so don't give the answer away.">
          <UTextarea v-model="draft.questionNote" :rows="2" autoresize class="w-full" />
        </UFormField>
        <UFormField label="Answer notes" help="For the host, about the answers.">
          <UTextarea v-model="draft.answerNote" :rows="2" autoresize class="w-full" />
        </UFormField>

        <UAlert v-if="problems.length" color="warning" variant="soft" icon="i-lucide-triangle-alert" :description="problems.join(' ')" />

        <div class="flex justify-end gap-2">
          <UButton color="neutral" variant="ghost" label="Cancel" @click="emit('cancel')" />
          <UButton type="submit" icon="i-lucide-check" label="Save" :disabled="problems.length > 0" data-testid="edit-save" />
        </div>
      </form>
    </template>
  </UModal>
</template>
