<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import type { FastestFingerQuestion } from "@/types";
import { blankFastestFingerQuestion, formatOrder, SAMPLE_FASTEST_FINGER_QUESTIONS } from "@/lib/fastestFinger";
import { fastestFingerFromCsv, fastestFingerToCsv } from "@/lib/loadCsv";
import {
  addFastestFingerQuestion,
  chooseFastestFingerQuestion,
  loadFastestFingerQuestions,
  removeFastestFingerQuestion,
  updateFastestFingerQuestion,
} from "@/state/fastestFinger";
import { hideCorrect } from "./useHideCorrect";
import FastestFingerQuestionEditor from "./FastestFingerQuestionEditor.vue";

const toast = useToast();
const round = computed(() => state.fastestFinger);
const active = computed(() => round.value.phase !== "idle");
const file = ref<File | null>(null);
const error = ref<string | null>(null);

function load(name: string, questions: FastestFingerQuestion[]) {
  loadFastestFingerQuestions(questions);
  error.value = null;
  toast.add({ title: "Fastest Finger questions loaded", description: `${name}: ${questions.length} questions`, icon: "i-lucide-list-checks" });
}

watch(file, async (chosen) => {
  if (!chosen) return;
  try {
    load(chosen.name, fastestFingerFromCsv(await chosen.text()));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    file.value = null;
  }
});

function downloadCsv() {
  const blob = new Blob([fastestFingerToCsv(round.value.questions)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "fastest-finger.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

const editing = ref<{ index: number | "new"; question: FastestFingerQuestion } | null>(null);

function saveQuestion(question: FastestFingerQuestion) {
  if (!editing.value) return;
  if (editing.value.index === "new") addFastestFingerQuestion(question);
  else updateFastestFingerQuestion(editing.value.index, question);
  editing.value = null;
}

const rowMenu = (index: number) => [
  [{ label: "Play this one next", icon: "i-lucide-skip-forward", disabled: active.value, onSelect: () => chooseFastestFingerQuestion(index) }],
  [{ label: "Delete", icon: "i-lucide-trash-2", color: "error" as const, disabled: active.value, onSelect: () => removeFastestFingerQuestion(index) }],
];
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-3">
      <UFileUpload
        v-model="file"
        accept=".csv,text/csv"
        label="Drop a Fastest Finger CSV here"
        description="Question, Answer A–D, Correct Order (like DBAC), Notes"
        icon="i-lucide-file-spreadsheet"
        class="w-full min-h-32"
        :disabled="active"
      />
      <UAlert v-if="error" color="error" variant="soft" icon="i-lucide-circle-x" title="Couldn't read that CSV" :description="error" />
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-flask-conical"
        label="Sample questions"
        :disabled="active"
        @click="load('Samples', SAMPLE_FASTEST_FINGER_QUESTIONS)"
      />
    </section>

    <section class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-semibold">Questions</h3>
        <UButton size="sm" color="neutral" variant="outline" icon="i-lucide-download" label="Download CSV" @click="downloadCsv()" />
      </div>
      <p class="text-sm text-muted">Rounds play them in order. Each round moves on to the next.</p>
      <ol class="divide-y divide-default rounded-lg border border-default">
        <li
          v-for="(question, index) in round.questions"
          :key="index"
          class="flex items-center gap-3 px-3 py-2 text-sm"
          :class="{ 'opacity-50': index < round.questionIndex }"
        >
          <span class="w-5 text-right text-locked font-show text-base">{{ index + 1 }}</span>
          <span class="flex-1 min-w-0">
            <span class="block truncate">{{ question.text }}</span>
            <span v-if="!hideCorrect" class="block text-xs text-muted truncate">{{ formatOrder(question.order) }}</span>
          </span>
          <UBadge v-if="index === round.questionIndex" color="primary" variant="subtle" :label="active ? 'Playing' : 'Next'" />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-pencil"
            aria-label="Edit question"
            @click="editing = { index, question }"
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
        @click="editing = { index: 'new', question: blankFastestFingerQuestion() }"
      />
    </section>

    <FastestFingerQuestionEditor
      v-if="editing"
      :key="String(editing.index)"
      :question="editing.question"
      :title="editing.index === 'new' ? 'New Fastest Finger question' : `Fastest Finger question ${editing.index + 1}`"
      @save="saveQuestion"
      @cancel="editing = null"
    />
  </div>
</template>
