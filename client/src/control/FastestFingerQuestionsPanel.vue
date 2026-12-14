<script setup lang="ts">
import { plainQuestion } from "@/lib/questionText";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import type { FastestFingerQuestion } from "@/types";
import { blankFastestFingerQuestion, formatOrder, SAMPLE_FASTEST_FINGER_QUESTIONS } from "@/lib/fastestFinger";
import { fastestFingerFromCsv, fastestFingerToCsv } from "@/lib/loadCsv";
import {
  addFastestFingerQuestion,
  canChooseFastestFingerQuestion,
  chooseFastestFingerQuestion,
  loadFastestFingerQuestions,
  removeFastestFingerQuestion,
  updateFastestFingerQuestion,
} from "@/state/fastestFinger";
import { hideCorrect } from "./useHideCorrect";
import FastestFingerQuestionEditor from "./FastestFingerQuestionEditor.vue";

const { t } = useI18n();
const toast = useToast();
const round = computed(() => state.fastestFinger);
const active = computed(() => round.value.phase !== "idle");
// Until the question goes up, the host can still switch to another one.
const canChoose = computed(() => round.value.phase === "idle" || (round.value.phase === "rules" && canChooseFastestFingerQuestion()));
const file = ref<File | null>(null);
const error = ref<string | null>(null);

function load(name: string, questions: FastestFingerQuestion[]) {
  loadFastestFingerQuestions(questions);
  error.value = null;
  toast.add({ title: t("fastestFinger.panel.loaded"), description: t("fastestFinger.panel.loadedDescription", { name, count: questions.length }), icon: "i-lucide-list-checks" });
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
  link.download = t("fastestFinger.csvFile");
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
  [{ label: t("fastestFinger.panel.playNext"), icon: "i-lucide-skip-forward", disabled: !canChoose.value || index === round.value.questionIndex, onSelect: () => chooseFastestFingerQuestion(index) }],
  [{ label: t("fastestFinger.panel.delete"), icon: "i-lucide-trash-2", color: "error" as const, disabled: active.value, onSelect: () => removeFastestFingerQuestion(index) }],
];
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-3">
      <UFileUpload
        v-model="file"
        accept=".csv,text/csv"
        :label="t('fastestFinger.panel.uploadLabel')"
        :description="t('fastestFinger.panel.uploadHint')"
        icon="i-lucide-file-spreadsheet"
        class="w-full min-h-32"
        :disabled="active"
      />
      <UAlert v-if="error" color="error" variant="soft" icon="i-lucide-circle-x" :title="t('common.couldntReadCsv')" :description="error" />
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-flask-conical"
        :label="t('fastestFinger.panel.sampleQuestions')"
        :disabled="active"
        @click="load(t('common.samples'), SAMPLE_FASTEST_FINGER_QUESTIONS)"
      />
    </section>

    <section class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-semibold">{{ t("common.questions") }}</h3>
        <UButton size="sm" color="neutral" variant="outline" icon="i-lucide-download" :label="t('common.downloadCsv')" @click="downloadCsv()" />
      </div>
      <p class="text-sm text-muted">{{ t("fastestFinger.panel.inOrder") }}</p>
      <ol class="divide-y divide-default rounded-lg border border-default">
        <li
          v-for="(question, index) in round.questions"
          :key="index"
          class="flex items-center gap-3 px-3 py-2 text-sm"
          :class="{ 'opacity-50': index < round.questionIndex }"
        >
          <span class="w-5 text-right text-locked font-show text-base">{{ index + 1 }}</span>
          <span class="flex-1 min-w-0">
            <span class="block truncate">{{ plainQuestion(question.text) }}</span>
            <span v-if="!hideCorrect" class="block text-xs text-muted truncate">{{ formatOrder(question.order) }}</span>
          </span>
          <UBadge v-if="index === round.questionIndex" color="primary" variant="subtle" :label="active && !canChoose ? t('fastestFinger.panel.playingBadge') : t('fastestFinger.panel.next')" />
          <UButton
            v-else
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-skip-forward"
            :label="t('fastestFinger.panel.playNextShort')"
            :disabled="!canChoose"
            @click="chooseFastestFingerQuestion(index)"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-pencil"
            :aria-label="t('common.editQuestion')"
            @click="editing = { index, question }"
          />
          <UDropdownMenu :items="rowMenu(index)">
            <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-ellipsis-vertical" :aria-label="t('common.more')" />
          </UDropdownMenu>
        </li>
      </ol>
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-plus"
        :label="t('fastestFinger.panel.add')"
        block
        @click="editing = { index: 'new', question: blankFastestFingerQuestion() }"
      />
    </section>

    <FastestFingerQuestionEditor
      v-if="editing"
      :key="String(editing.index)"
      :question="editing.question"
      :title="editing.index === 'new' ? t('fastestFinger.panel.newTitle') : t('fastestFinger.panel.editTitle', { number: editing.index + 1 })"
      @save="saveQuestion"
      @cancel="editing = null"
    />
  </div>
</template>
