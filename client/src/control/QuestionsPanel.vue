<script setup lang="ts">
import { ref, watch } from "vue";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import { loadQuestionStack } from "@/state/actions";
import { formatMoney } from "@/lib/money";
import { questionsFromCsv } from "@/lib/loadCsv";
import { allAs, ogiOgas } from "@/lib/questionStacks";
import type { Question } from "@/types";
import { hideAnswers } from "./useHideAnswers";

const toast = useToast();
const file = ref<File | null>(null);
const error = ref<string | null>(null);

function load(name: string, stack: Question[]) {
  loadQuestionStack(stack);
  error.value = null;
  toast.add({ title: "Questions loaded", description: `${name}: ${stack.length} questions`, icon: "i-lucide-list-checks" });
}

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
        label="Drop a question CSV here"
        description="Level, Value, Safety, Question, Answer A–D, Correct Answer, Fifty-Fifty Answer, Question Notes, Answer Notes"
        icon="i-lucide-file-spreadsheet"
        class="w-full min-h-36"
        data-testid="csv-upload"
      />
      <UAlert v-if="error" color="error" variant="soft" icon="i-lucide-circle-x" title="Couldn't read that CSV" :description="error" />
      <div class="flex flex-wrap gap-2">
        <UButton color="neutral" variant="outline" icon="i-lucide-flask-conical" label="Sample: all answers C" @click="load('Sample: all answers C', allAs)" />
        <UButton color="neutral" variant="outline" icon="i-lucide-flask-conical" label="Sample: Ogi Ogas" @click="load('Sample: Ogi Ogas', ogiOgas)" />
      </div>
    </section>

    <section class="space-y-2">
      <h3 class="font-semibold">Current stack</h3>
      <ol class="divide-y divide-default rounded-lg border border-default">
        <li v-for="(question, index) in state.questionStack" :key="index" class="flex gap-3 px-3 py-2 text-sm">
          <span class="w-5 text-right text-locked font-show text-base">{{ index + 1 }}</span>
          <span class="w-24 tabular-nums" :class="question.safety ? 'text-highlighted font-semibold' : 'text-muted'">
            {{ formatMoney(question.value) }}
          </span>
          <span class="flex-1 min-w-0">
            <span class="block truncate">{{ question.text }}</span>
            <span v-if="!hideAnswers" class="block text-xs text-muted truncate">
              {{ question.correctAnswer }}: {{ question.answers[question.correctAnswer] }}
            </span>
          </span>
        </li>
      </ol>
    </section>
  </div>
</template>
