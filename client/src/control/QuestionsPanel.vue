<script setup lang="ts">
import { ref, watch } from "vue";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import {
  addQuestion,
  blankQuestion,
  loadQuestionStack,
  moveQuestion,
  removeQuestion,
  setCurrencySymbol,
  setSafetyNetMode,
  updateQuestion,
} from "@/state/actions";
import { formatMoney } from "@/lib/money";
import { questionsFromCsv, questionsToCsv } from "@/lib/loadCsv";
import { sampleStacks } from "@/lib/questionStacks";
import type { Question } from "@/types";
import { hideCorrect } from "./useHideCorrect";
import QuestionEditor from "./QuestionEditor.vue";

const toast = useToast();

const sampleItems = sampleStacks.map((sample) => ({
  label: sample.name,
  onSelect: () => load(`Sample: ${sample.name}`, sample.stack),
}));
const file = ref<File | null>(null);
const error = ref<string | null>(null);

function load(name: string, stack: Question[]) {
  loadQuestionStack(stack);
  error.value = null;
  toast.add({ title: "Questions loaded", description: `${name}: ${stack.length} questions`, icon: "i-lucide-list-checks" });
}

function downloadCsv() {
  const blob = new Blob([questionsToCsv(state.questionStack)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "questions.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

// The question being edited: its place in the stack, or "new" for one being added.
const editing = ref<{ index: number | "new"; question: Question } | null>(null);

function editQuestion(index: number) {
  editing.value = { index, question: state.questionStack[index] };
}

function newQuestion() {
  const last = state.questionStack.at(-1);
  editing.value = { index: "new", question: blankQuestion(last ? last.value * 2 : 100) };
}

function saveQuestion(question: Question) {
  if (!editing.value) return;
  if (editing.value.index === "new") addQuestion(question);
  else updateQuestion(editing.value.index, question);
  editing.value = null;
}

const rowMenu = (index: number) => [
  [
    { label: "Move up", icon: "i-lucide-arrow-up", disabled: index === 0, onSelect: () => moveQuestion(index, -1) },
    {
      label: "Move down",
      icon: "i-lucide-arrow-down",
      disabled: index === state.questionStack.length - 1,
      onSelect: () => moveQuestion(index, 1),
    },
  ],
  [{ label: "Delete", icon: "i-lucide-trash-2", color: "error" as const, onSelect: () => removeQuestion(index) }],
];

watch(file, async (chosen) => {
  if (!chosen) return;
  try {
    load(chosen.name, questionsFromCsv(await chosen.text()));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    file.value = null;
  }
});
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-2">
      <UFormField
        label="Currency"
        description="Written before every value, exactly as typed. Changing it relabels every value, everywhere, straight away; the values themselves stay as they are."
        :hint="`e.g. ${formatMoney(64000)}`"
      >
        <UInput
          :model-value="state.settings.currencySymbol"
          placeholder="$"
          icon="i-lucide-banknote"
          class="w-full"
          data-testid="currency"
          @update:model-value="setCurrencySymbol(String($event))"
        />
      </UFormField>
      <UFormField
        label="Safety nets"
        description="When the contestant picks, only the first safe haven below the top is fixed. Before each later question, a button beside the big button makes it their second safety net, once a game. The stack's other safe havens below the top are ignored."
      >
        <USwitch
          :model-value="state.settings.safetyNets === 'player-choice'"
          label="Contestant picks the second safety net"
          data-testid="safety-net-mode"
          @update:model-value="setSafetyNetMode($event ? 'player-choice' : 'fixed')"
        />
      </UFormField>
    </section>

    <section class="space-y-3">
      <UAlert
        color="warning"
        variant="soft"
        icon="i-lucide-triangle-alert"
        description="Loading a stack starts a new game: progress, lifelines and the current question are reset."
      />
      <UFileUpload
        v-model="file"
        accept=".csv,text/csv"
        label="Drop a question CSV here, or one you downloaded"
        description="Level, Value, Safety, Question, Answer A–D, Correct Answer, Fifty-Fifty Answer, Question Notes, Answer Notes"
        icon="i-lucide-file-spreadsheet"
        class="w-full min-h-36"
        data-testid="csv-upload"
      />
      <UAlert v-if="error" color="error" variant="soft" icon="i-lucide-circle-x" title="Couldn't read that CSV" :description="error" />
      <UDropdownMenu :items="sampleItems" :content="{ align: 'start' }">
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-flask-conical"
          trailing-icon="i-lucide-chevron-down"
          label="Load a sample stack"
          data-testid="sample-stacks"
        />
      </UDropdownMenu>
    </section>

    <section class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-semibold">Current stack</h3>
        <UButton
          size="sm"
          color="neutral"
          variant="outline"
          icon="i-lucide-download"
          label="Download CSV"
          data-testid="csv-download"
          @click="downloadCsv()"
        />
      </div>
      <p class="text-sm text-muted">
        Edits apply straight away, without resetting the game. Moving a question keeps the ladder's values in place.
      </p>
      <ol class="divide-y divide-default rounded-lg border border-default">
        <li
          v-for="(question, index) in state.questionStack"
          :key="index"
          class="flex items-center gap-3 px-3 py-2 text-sm"
          data-testid="stack-row"
        >
          <span class="w-5 text-right text-locked font-show text-base">{{ index + 1 }}</span>
          <span class="w-24 tabular-nums" :class="question.safety ? 'text-highlighted font-semibold' : 'text-muted'">
            {{ formatMoney(question.value) }}
          </span>
          <span class="flex-1 min-w-0">
            <span class="block truncate">{{ question.text }}</span>
            <span v-if="!hideCorrect" class="block text-xs text-muted truncate">
              {{ question.correctAnswer }}: {{ question.answers[question.correctAnswer] }}
            </span>
          </span>
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-pencil"
            aria-label="Edit question"
            data-testid="edit-question"
            @click="editQuestion(index)"
          />
          <UDropdownMenu :items="rowMenu(index)">
            <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-ellipsis-vertical" aria-label="More" />
          </UDropdownMenu>
        </li>
      </ol>
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-plus"
        label="Add question"
        block
        data-testid="add-question"
        @click="newQuestion()"
      />
    </section>

    <QuestionEditor
      v-if="editing"
      :key="String(editing.index)"
      :question="editing.question"
      :title="editing.index === 'new' ? 'New question' : `Question ${editing.index + 1}`"
      @save="saveQuestion"
      @cancel="editing = null"
    />
  </div>
</template>
