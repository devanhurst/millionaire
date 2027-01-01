<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { alternateProblem, blankStack, clearFallbackStack, gameUnderWay, loadQuestionStack, setFallbackStack } from "@/state/actions";
import { questionsFromCsv, questionsToCsv } from "@/lib/loadCsv";
import { isSampleName, sampleStacks } from "@/lib/questionStacks";
import { deleteSavedStack, isSavedStack, savedStacks, saveStack, type SavedStack } from "@/lib/savedStacks";
import { PLAYABLE_LENGTHS } from "@/lib/rounds";
import type { Question, StackId } from "@/types";
import ConfirmModal from "./ConfirmModal.vue";

// One of the game's two sets of questions: what's loaded, whether it's ready,
// and the ways to replace it. A CSV can also be dropped anywhere on it.
const props = defineProps<{ stack: StackId; selected?: boolean }>();
const emit = defineEmits<{ loaded: []; write: [] }>();
const { t } = useI18n();

const fallback = computed(() => props.stack === "fallbackStack");
const questions = computed(() => state[props.stack]);
const loaded = computed(() => questions.value.length > 0);
const name = computed(() => {
  const id = state[`${props.stack}SavedId`];
  const own = savedStacks.value.find((stack) => stack.id === id)?.name;
  return own || state[`${props.stack}Name`] || t("setup.unnamed");
});

// Questions that can't be played: blank, or for the fallback stack, the same
// as the one they would replace.
const unusable = computed(
  () =>
    questions.value.filter((question, index) => (fallback.value ? alternateProblem(index) : !question.text.trim())).length,
);
const saved = (stack: StackId) => isSavedStack(state[`${stack}SavedId`]);
// Neither a saved stack nor a sample, so this is the only copy: written in the
// app, or a saved stack since deleted or changed to the other format.
const onlyCopy = (stack: StackId) =>
  !saved(stack) && !isSampleName(state[`${stack}Name`]) && state[stack].some((question) => question.text.trim());
// Switch the Question's may be written only where they're wanted.
const partial = computed(
  () => fallback.value && !state.fallbackStackName && unusable.value > 0 && unusable.value < questions.value.length,
);
const ready = computed(() => loaded.value && !unusable.value);
const status = computed(() => {
  if (!loaded.value) return t("setup.needs", { count: state.questionStack.length });
  if (partial.value) return t("setup.partial", { ready: questions.value.length - unusable.value, count: questions.value.length });
  const count = t("questions.formatItem", { count: questions.value.length });
  if (!unusable.value) return count;
  return t(fallback.value ? "setup.unusable" : "setup.blank", { count: unusable.value }, unusable.value);
});

const error = ref<string | null>(null);
const picker = useTemplateRef<HTMLInputElement>("picker");
const dragging = ref(false);

// Whatever would be lost is asked about first: a game under way, which loading
// the main questions starts over, or questions with no other copy.
interface Change {
  title: string;
  description: string;
  label: string;
  icon: string;
  run: () => void;
}
const waiting = ref<Change | null>(null);
const confirming = computed({
  get: () => !!waiting.value,
  set: (open) => {
    if (!open) waiting.value = null;
  },
});

// Why a stack can't be loaded here, if it can't.
function lengthProblem({ length }: Question[]): string | null {
  if (fallback.value) {
    return length === state.questionStack.length
      ? null
      : t("setup.fallbackLength", { count: length, expected: state.questionStack.length });
  }
  return PLAYABLE_LENGTHS.includes(length) ? null : t("questions.wrongLength", { count: length });
}

function load(from: string, stack: Question[], savedId: string | null = null) {
  error.value = lengthProblem(stack);
  if (error.value) return;
  if (fallback.value) {
    const run = () => {
      setFallbackStack(stack, from, savedId);
      emit("loaded");
    };
    if (onlyCopy("fallbackStack")) ask(t("setup.confirmLoad"), [t("setup.confirmLoses")], t("setup.replace"), run);
    else run();
    return;
  }
  const underWay = gameUnderWay();
  const lost = [
    ...(underWay ? [t("setup.confirmLoadHint")] : []),
    ...(onlyCopy("questionStack") ? [t("setup.confirmLoses")] : []),
    ...(onlyCopy("fallbackStack") && stack.length !== state.fallbackStack.length ? [t("setup.confirmDropsFallback")] : []),
  ];
  const run = () => {
    loadQuestionStack(stack, from, savedId);
    emit("loaded");
  };
  if (lost.length) ask(t("setup.confirmLoad"), lost, t(underWay ? "setup.confirmLoadLabel" : "setup.replace"), run);
  else run();
}

function ask(title: string, lost: string[], label: string, run: () => void, icon = "i-lucide-rotate-ccw") {
  waiting.value = { title, description: lost.join(" "), label, icon, run };
}

// Clears the main questions, to write a set in the app.
function startBlank() {
  error.value = null;
  const lost = [
    ...(saved("questionStack") ? [] : [t("setup.confirmLoses")]),
    ...(gameUnderWay() ? [t("setup.confirmLoadHint")] : []),
  ];
  const run = () => {
    loadQuestionStack(blankStack(), "");
    emit("loaded");
  };
  if (lost.length) ask(t("setup.confirmBlank"), lost, t("setup.confirmBlankLabel"), run);
  else run();
}

function remove() {
  if (saved("fallbackStack")) clearFallbackStack();
  else ask(t("setup.confirmRemove"), [t("setup.confirmRemoveHint")], t("setup.remove"), clearFallbackStack, "i-lucide-x");
}

const askDelete = ({ id, name }: SavedStack) =>
  ask(t("setup.confirmDelete", { name }), [t("setup.confirmDeleteHint")], t("setup.delete"), () => deleteSavedStack(id), "i-lucide-trash-2");

async function loadFile(file: File | undefined) {
  if (!file) return;
  try {
    const stack = questionsFromCsv(await file.text());
    error.value = lengthProblem(stack);
    if (error.value) return;
    const from = file.name.replace(/\.csv$/i, "");
    // Saved before anything is asked, so that one can be added during a game.
    const id = saveStack(from, stack);
    // It may have been numbered.
    load(savedStacks.value.find((own) => own.id === id)?.name ?? from, stack, id);
    if (!id) error.value = t("setup.notSaved");
  } catch (e) {
    error.value = `${t("common.couldntReadCsv")}: ${e instanceof Error ? e.message : String(e)}`;
  }
}

function pick(event: Event) {
  const input = event.target as HTMLInputElement;
  void loadFile(input.files?.[0]);
  // So the same file can be chosen again once it's fixed.
  input.value = "";
}

function drop(event: DragEvent) {
  dragging.value = false;
  void loadFile(event.dataTransfer?.files[0]);
}

const sources = computed(() => [
  [{ label: t("setup.fromCsv"), icon: "i-lucide-file-spreadsheet", onSelect: () => picker.value?.click() }],
  ...(fallback.value ? [] : [[{ label: t("setup.startBlank"), icon: "i-lucide-pencil", onSelect: startBlank }]]),
  ...(savedStacks.value.length
    ? [
        [
          { type: "label" as const, label: t("setup.saved") },
          ...savedStacks.value.map((own) => ({
            label: own.name,
            icon: own.id === state[`${props.stack}SavedId`] ? "i-lucide-check" : undefined,
            disabled: !!lengthProblem(own.questions),
            onSelect: () => load(own.name, own.questions, own.id),
          })),
          {
            label: t("setup.deleteSaved"),
            icon: "i-lucide-trash-2",
            children: savedStacks.value.map((own) => ({ label: own.name, onSelect: () => askDelete(own) })),
          },
        ],
      ]
    : []),
  [
    { type: "label" as const, label: t("common.samples") },
    ...sampleStacks.map((sample) => ({
      label: sample.name,
      disabled: fallback.value && sample.stack.length !== state.questionStack.length,
      onSelect: () => load(sample.name, sample.stack),
    })),
  ],
]);

function downloadCsv() {
  const blob = new Blob([questionsToCsv(questions.value)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  // By its own name, so that loading it again keeps the name.
  link.download = state[`${props.stack}Name`] ? `${name.value}.csv` : t(fallback.value ? "setup.fallbackCsvFile" : "questions.csvFile");
  link.click();
  URL.revokeObjectURL(link.href);
}
</script>

<template>
  <section
    class="rounded-lg border p-4 space-y-3 transition-colors min-w-0"
    :class="dragging ? 'border-primary bg-primary/10' : selected ? 'border-primary/60' : 'border-default'"
    :data-testid="`slot-${stack}`"
    @dragover.prevent="dragging = true"
    @dragleave="dragging = false"
    @drop.prevent="drop"
  >
    <div class="flex items-start gap-3">
      <UIcon
        :name="ready ? 'i-lucide-circle-check' : partial ? 'i-lucide-circle-dashed' : 'i-lucide-triangle-alert'"
        class="size-5 shrink-0 mt-0.5"
        :class="ready ? 'text-correct' : partial ? 'text-muted' : 'text-warning'"
      />
      <div class="min-w-0">
        <h3 class="text-xs uppercase tracking-wider text-muted">{{ t(fallback ? "setup.fallback" : "setup.main") }}</h3>
        <p class="font-semibold truncate" :title="loaded ? name : undefined">{{ loaded ? name : t("setup.notLoaded") }}</p>
        <p class="text-sm" :class="ready || partial ? 'text-muted' : 'text-warning'">{{ status }}</p>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <input ref="picker" type="file" accept=".csv,text/csv" class="hidden" :data-testid="`upload-${stack}`" @change="pick" />
      <UDropdownMenu :items="sources" :content="{ align: 'start' }">
        <UButton
          size="sm"
          :color="loaded ? 'neutral' : 'primary'"
          :variant="loaded ? 'outline' : 'solid'"
          icon="i-lucide-folder-open"
          trailing-icon="i-lucide-chevron-down"
          :label="t(loaded ? 'setup.replace' : 'setup.choose')"
          :data-testid="`choose-${stack}`"
        />
      </UDropdownMenu>
      <UButton
        v-if="fallback && !loaded"
        size="sm"
        color="neutral"
        variant="outline"
        icon="i-lucide-pencil"
        :label="t('setup.writeOwn')"
        data-testid="write-own"
        @click="emit('write')"
      />
      <UButton v-if="loaded" size="sm" color="neutral" variant="ghost" icon="i-lucide-download" :label="t('setup.download')" @click="downloadCsv()" />
      <UButton
        v-if="loaded && fallback"
        size="sm"
        color="neutral"
        variant="ghost"
        icon="i-lucide-x"
        :title="t('setup.remove')"
        :aria-label="t('setup.remove')"
        @click="remove()"
      />
    </div>
    <UAlert v-if="error" color="error" variant="soft" icon="i-lucide-circle-x" :description="error" />

    <ConfirmModal
      v-model:open="confirming"
      :title="waiting?.title ?? ''"
      :description="waiting?.description ?? ''"
      :label="waiting?.label ?? ''"
      :icon="waiting?.icon ?? ''"
      @confirm="waiting?.run()"
    />
  </section>
</template>
