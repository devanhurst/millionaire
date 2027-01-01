<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import { clearFallbackStack, setFallbackStack } from "@/state/actions";
import { questionsFromCsv } from "@/lib/loadCsv";
import { sampleStacks } from "@/lib/questionStacks";
import { plainQuestion } from "@/lib/questionText";
import type { Question } from "@/types";
import { hideCorrect } from "./useHideCorrect";

// Picks the stack Switch the Question takes its alternates from.
const { t } = useI18n();
const toast = useToast();
const error = ref<string | null>(null);
const picker = useTemplateRef<HTMLInputElement>("picker");

function load(name: string, stack: Question[]) {
  const count = stack.length;
  if (!setFallbackStack(stack)) {
    error.value = t("questions.fallbackLength", { count, expected: state.questionStack.length });
    return;
  }
  error.value = null;
  toast.add({ title: t("questions.fallbackLoaded"), description: t("questions.loadedDescription", { name, count }), icon: "i-lucide-list-checks" });
}

async function loadFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    load(file.name, questionsFromCsv(await file.text()));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    // So the same file can be chosen again once it's fixed.
    input.value = "";
  }
}

const sampleItems = computed(() =>
  sampleStacks.map(({ name, stack }) => ({
    label: name,
    disabled: stack.length !== state.questionStack.length,
    onSelect: () => load(t("common.sampleName", { name }), stack),
  })),
);

// Top prize first, like the current stack.
const rows = computed(() => [...state.fallbackStack].reverse());
</script>

<template>
  <section class="space-y-2" data-testid="fallback-stack">
    <h3 class="font-semibold">{{ t("questions.fallback") }}</h3>
    <p class="text-sm text-muted">{{ t("questions.fallbackHint") }}</p>
    <div class="flex flex-wrap gap-2">
      <input ref="picker" type="file" accept=".csv,text/csv" class="hidden" data-testid="fallback-upload" @change="loadFile" />
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-file-spreadsheet"
        :label="t('questions.fallbackUpload')"
        @click="picker?.click()"
      />
      <UDropdownMenu :items="sampleItems" :content="{ align: 'start' }">
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-flask-conical"
          trailing-icon="i-lucide-chevron-down"
          :label="t('questions.fallbackSample')"
          data-testid="fallback-samples"
        />
      </UDropdownMenu>
      <UButton
        v-if="rows.length"
        color="neutral"
        variant="ghost"
        icon="i-lucide-x"
        :label="t('questions.fallbackRemove')"
        data-testid="fallback-remove"
        @click="clearFallbackStack()"
      />
    </div>
    <UAlert v-if="error" color="error" variant="soft" icon="i-lucide-circle-x" :description="error" data-testid="fallback-error" />
    <p v-if="!rows.length" class="text-sm text-muted italic">{{ t("questions.fallbackNone") }}</p>
    <ol v-else class="divide-y divide-default rounded-lg border border-default">
      <li v-for="question in rows" :key="question.number" class="flex gap-3 px-3 py-2 text-sm" data-testid="fallback-row">
        <span class="w-5 text-right text-locked font-show text-base">{{ question.number }}</span>
        <span class="flex-1 min-w-0">
          <span class="block line-clamp-2">{{ plainQuestion(question.text) }}</span>
          <span v-if="!hideCorrect" class="block text-xs text-muted truncate">
            {{ question.correctAnswer }}: {{ question.answers[question.correctAnswer] }}
          </span>
        </span>
      </li>
    </ol>
  </section>
</template>
