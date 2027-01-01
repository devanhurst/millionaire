<script setup lang="ts">
import { plainQuestion } from "@/lib/questionText";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import {
  loadQuestionStack,
  moveQuestion,
  sanitizeMillionaireTitle,
  setCurrencySymbol,
  setFormat,
  setMillionaireTitle,
  updateQuestion,
} from "@/state/actions";
import { DEFAULT_MILLIONAIRE_TITLE, MAX_MILLIONAIRE_TITLE_LENGTH } from "@/state/defaults";
import { formatMoney } from "@/lib/money";
import { questionsFromCsv, questionsToCsv } from "@/lib/loadCsv";
import { sampleStacks } from "@/lib/questionStacks";
import { FORMATS, PLAYABLE_LENGTHS } from "@/lib/rounds";
import type { Question } from "@/types";
import { hideCorrect } from "./useHideCorrect";
import FallbackStack from "./FallbackStack.vue";
import QuestionEditor from "./QuestionEditor.vue";
import ValueInput from "./ValueInput.vue";

const { t } = useI18n();
const toast = useToast();

const sampleItems = computed(() => sampleStacks.map((sample) => ({
  label: sample.name,
  onSelect: () => load(t("common.sampleName", { name: sample.name }), sample.stack),
})));
const file = ref<File | null>(null);
const error = ref<string | null>(null);

function load(name: string, stack: Question[]) {
  if (!PLAYABLE_LENGTHS.includes(stack.length)) {
    throw new Error(t("questions.wrongLength", { count: stack.length }));
  }
  loadQuestionStack(stack);
  error.value = null;
  toast.add({ title: t("questions.loaded"), description: t("questions.loadedDescription", { name, count: stack.length }), icon: "i-lucide-list-checks" });
}

function downloadCsv() {
  const blob = new Blob([questionsToCsv(state.questionStack)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = t("questions.csvFile");
  link.click();
  URL.revokeObjectURL(link.href);
}

const formatItems = computed(() =>
  FORMATS.map((format) => ({ label: t("questions.formatItem", { count: format.length }), value: format.length })),
);

// The question being edited, by its place in the stack.
const editing = ref<{ index: number; question: Question } | null>(null);

function editQuestion(index: number) {
  editing.value = { index, question: state.questionStack[index] };
}

function saveQuestion(question: Question) {
  if (!editing.value) return;
  updateQuestion(editing.value.index, question);
  editing.value = null;
}

// Listed top prize first, like the money ladder, so "up" means a later question.
const rows = computed(() => state.questionStack.map((question, index) => ({ question, index })).reverse());

const rowMenu = (index: number) => [
  [
    {
      label: t("questions.moveUp"),
      icon: "i-lucide-arrow-up",
      disabled: index === state.questionStack.length - 1,
      onSelect: () => moveQuestion(index, 1),
    },
    { label: t("questions.moveDown"), icon: "i-lucide-arrow-down", disabled: index === 0, onSelect: () => moveQuestion(index, -1) },
  ],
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
function onMillionaireTitleInput(event: Event) {
  const input = event.target as HTMLInputElement | null;
  if (!input) return;
  const cleaned = sanitizeMillionaireTitle(input.value);
  if (input.value !== cleaned) input.value = cleaned;
  setMillionaireTitle(cleaned);
}
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-2">
      <UFormField
:label="t('questions.currency')"
        :description="t('questions.currencyHint')"
        :hint="t('questions.currencyExample', { example: formatMoney(64000) })"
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
        :label="t('questions.millionaireTitle')"
        :description="t('questions.millionaireTitleHint')"
      >
        <UInput
          :model-value="state.settings.millionaireTitle"
          :placeholder="DEFAULT_MILLIONAIRE_TITLE"
          :maxlength="MAX_MILLIONAIRE_TITLE_LENGTH"
          icon="i-lucide-type"
          class="w-full"
          :ui="{ base: 'uppercase' }"
          data-testid="millionaire-title"
          @input="onMillionaireTitleInput"
        />
      </UFormField>
      <UFormField
:label="t('questions.format')"
        :description="t('questions.formatHint')"
      >
        <USelect
          :model-value="state.questionStack.length"
          :items="formatItems"
          class="w-48"
          data-testid="format"
          @update:model-value="setFormat(Number($event))"
        />
      </UFormField>
    </section>

    <section class="space-y-3">
      <UAlert
        color="warning"
        variant="soft"
        icon="i-lucide-triangle-alert"
        :description="t('questions.loadWarning')"
      />
      <UFileUpload
        v-model="file"
        accept=".csv,text/csv"
        :label="t('questions.uploadLabel')"
        :description="t('questions.uploadHint')"
        icon="i-lucide-file-spreadsheet"
        class="w-full min-h-36"
        data-testid="csv-upload"
      />
      <UAlert v-if="error" color="error" variant="soft" icon="i-lucide-circle-x" :title="t('common.couldntReadCsv')" :description="error" />
      <UDropdownMenu :items="sampleItems" :content="{ align: 'start' }">
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-flask-conical"
          trailing-icon="i-lucide-chevron-down"
          :label="t('questions.loadSample')"
          data-testid="sample-stacks"
        />
      </UDropdownMenu>
    </section>

    <section class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-semibold">{{ t("questions.current") }}</h3>
        <UButton
          size="sm"
          color="neutral"
          variant="outline"
          icon="i-lucide-download"
          :label="t('common.downloadCsv')"
          data-testid="csv-download"
          @click="downloadCsv()"
        />
      </div>
      <p class="text-sm text-muted">
        {{ t("questions.editsHint") }}
      </p>
      <ol class="divide-y divide-default rounded-lg border border-default">
        <li
          v-for="{ question, index } in rows"
          :key="index"
          class="flex items-center gap-3 px-3 py-2 text-sm"
          data-testid="stack-row"
        >
          <span class="w-5 text-right text-locked font-show text-base">{{ index + 1 }}</span>
          <ValueInput :index="index" :value="question.value" />
          <span class="flex-1 min-w-0">
            <span v-if="question.text" class="block line-clamp-2">{{ plainQuestion(question.text) }}</span>
            <span v-else class="block truncate text-muted italic">{{ t("questions.blank") }}</span>
            <span v-if="!hideCorrect" class="block text-xs text-muted truncate">
              {{ question.correctAnswer }}: {{ question.answers[question.correctAnswer] }}
            </span>
          </span>
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-pencil"
            :aria-label="t('common.editQuestion')"
            data-testid="edit-question"
            @click="editQuestion(index)"
          />
          <UDropdownMenu :items="rowMenu(index)">
            <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-ellipsis-vertical" :aria-label="t('common.more')" />
          </UDropdownMenu>
        </li>
      </ol>
    </section>

    <FallbackStack />

    <QuestionEditor
      v-if="editing"
      :key="String(editing.index)"
      :question="editing.question"
      :title="t('questions.questionTitle', { number: editing.index + 1 })"
      @save="saveQuestion"
      @cancel="editing = null"
    />
  </div>
</template>
