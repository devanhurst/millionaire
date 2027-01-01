<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { alternateProblem, blankStack, clearFallbackStack, gameUnderWay, loadQuestionStack, setFallbackStack } from "@/state/actions";
import { questionsFromCsv, questionsToCsv } from "@/lib/loadCsv";
import { sampleStacks } from "@/lib/questionStacks";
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
  const saved = fallback.value ? state.fallbackStackName : state.questionStackName;
  return saved || t("setup.unnamed");
});

// Questions that can't be played: blank, or for the fallback stack, the same
// as the one they would replace.
const unusable = computed(
  () =>
    questions.value.filter((question, index) => (fallback.value ? alternateProblem(index) : !question.text.trim())).length,
);
// Written in the app rather than loaded, so this is the only copy.
const written = (stack: StackId) =>
  !(stack === "fallbackStack" ? state.fallbackStackName : state.questionStackName) &&
  state[stack].some((question) => question.text.trim());
// Switch the Question's may be written only where they're wanted.
const partial = computed(
  () => fallback.value && written("fallbackStack") && unusable.value > 0 && unusable.value < questions.value.length,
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

function load(from: string, stack: Question[]) {
  error.value = null;
  if (fallback.value) {
    if (stack.length !== state.questionStack.length) {
      error.value = t("setup.fallbackLength", { count: stack.length, expected: state.questionStack.length });
      return;
    }
    const run = () => {
      setFallbackStack(stack, from);
      emit("loaded");
    };
    if (written("fallbackStack")) ask(t("setup.confirmLoad"), [t("setup.confirmLoses")], t("setup.replace"), run);
    else run();
    return;
  }
  if (!PLAYABLE_LENGTHS.includes(stack.length)) {
    error.value = t("questions.wrongLength", { count: stack.length });
    return;
  }
  const underWay = gameUnderWay();
  const lost = [
    ...(underWay ? [t("setup.confirmLoadHint")] : []),
    ...(written("questionStack") ? [t("setup.confirmLoses")] : []),
    ...(written("fallbackStack") && stack.length !== state.fallbackStack.length ? [t("setup.confirmDropsFallback")] : []),
  ];
  const run = () => {
    loadQuestionStack(stack, from);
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
  const lost = [t("setup.confirmLoses"), ...(gameUnderWay() ? [t("setup.confirmLoadHint")] : [])];
  ask(t("setup.confirmBlank"), lost, t("setup.confirmBlankLabel"), () => {
    loadQuestionStack(blankStack(), "");
    emit("loaded");
  });
}

const remove = () =>
  ask(t("setup.confirmRemove"), [t("setup.confirmRemoveHint")], t("setup.remove"), clearFallbackStack, "i-lucide-x");

async function loadFile(file: File | undefined) {
  if (!file) return;
  try {
    load(file.name.replace(/\.csv$/i, ""), questionsFromCsv(await file.text()));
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
  link.download = t(fallback.value ? "setup.fallbackCsvFile" : "questions.csvFile");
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
