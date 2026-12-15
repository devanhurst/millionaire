<script setup lang="ts">
import { plainQuestion } from "@/lib/questionText";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { OPTION_LETTERS, type OptionLetter } from "@/types";
import { formatOrder, formatTime, outcome, rankedStandings, standings } from "@/lib/fastestFinger";
import { nextFastestFingerQuestion, pullFastestFinger, setTimeLimit } from "@/state/fastestFinger";
import { fastestFingerStep, secondsLeft } from "./useFastestFingerFlow";
import { runPrimaryCue } from "@/lib/primaryCue";
import { hideCorrect } from "./useHideCorrect";
import FastestFingerContestants from "./FastestFingerContestants.vue";
import FastestFingerQuestionsPanel from "./FastestFingerQuestionsPanel.vue";

const { t } = useI18n();
const round = computed(() => state.fastestFinger);
const active = computed(() => round.value.phase !== "idle");
// The round's question once it's up; before then, the one it will play.
const question = computed(() => round.value.question ?? nextFastestFingerQuestion() ?? null);
const questionNumber = computed(() => Math.min(round.value.questionIndex + 1, round.value.questions.length));
const questionsOpen = ref(false);

// With the correct answer hidden, the order shows only as it goes on screen.
const orderShown = computed(() => {
  if (!question.value) return [];
  if (!hideCorrect.value) return question.value.order;
  const phase = round.value.phase;
  if (phase === "board" || phase === "results") return question.value.order;
  return phase === "order" ? question.value.order.slice(0, round.value.revealed) : [];
});
// With the correct answer hidden, the note waits for the whole order.
const noteShown = computed(() => !hideCorrect.value || orderShown.value.length === question.value?.order.length);
const placeOf = (letter: OptionLetter) => {
  const place = orderShown.value.indexOf(letter);
  return place === -1 ? null : place + 1;
};

const inRound = computed(() => !["idle", "rules"].includes(round.value.phase));
const rows = computed(() => standings(round.value.players, round.value.responses, round.value.question?.order ?? []));
const answered = computed(() => rows.value.filter((row) => row.answer).length);
// Correctness shows once the keypads close, or at the reveal with the answer hidden.
const marksShown = computed(() =>
  hideCorrect.value ? round.value.phase === "results" : !["question", "answering"].includes(round.value.phase),
);
const result = computed(() => outcome(rows.value));
// Once marks show, the correct answerers lead, fastest first; until then, by speed alone.
const fastestFirst = computed(() =>
  marksShown.value
    ? rankedStandings(rows.value)
    : [...rows.value].sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity)),
);
</script>

<template>
  <UCard :ui="{ body: 'p-0 sm:p-0' }">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <UBadge color="primary" variant="subtle" size="lg" class="font-show text-lg" icon="i-lucide-zap">
            {{ t("fastestFinger.title") }}
          </UBadge>
          <UBadge :color="active ? 'warning' : 'neutral'" variant="outline">{{ t(`fastestFinger.phase.${round.phase}`) }}</UBadge>
        </div>
        <div class="flex items-center gap-2">
          <UFormField :label="t('fastestFinger.seconds')" orientation="horizontal" class="items-center">
            <UInputNumber
              :model-value="round.timeLimit"
              :min="1"
              :max="120"
              size="sm"
              class="w-28"
              :disabled="active"
              @update:model-value="(value: number | null) => value && setTimeLimit(value)"
            />
          </UFormField>
          <UButton color="neutral" variant="ghost" icon="i-lucide-list-ordered" :label="t('common.questions')" @click="questionsOpen = true" />
          <UButton
            v-if="active"
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            :label="t('common.pull')"
            :title="t('fastestFinger.pullHint')"
            @click="pullFastestFinger()"
          />
        </div>
      </div>
    </template>

    <div class="p-4 sm:p-6 space-y-5">
      <template v-if="question">
        <div class="flex items-center justify-between gap-3 text-sm text-muted">
          <span>{{ t("fastestFinger.questionOf", { number: questionNumber, total: round.questions.length }) }}</span>
          <span v-if="secondsLeft !== null" class="font-show text-3xl tabular-nums text-locked" data-testid="ff-countdown">
            {{ secondsLeft.toFixed(1) }}
          </span>
        </div>
        <p class="font-show text-2xl sm:text-3xl leading-snug text-center text-highlighted text-balance">
          {{ plainQuestion(question.text) }}
        </p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div
            v-for="letter in OPTION_LETTERS"
            :key="letter"
            class="flex items-center gap-3 rounded-full border-2 border-lozenge bg-stage-900 px-6 py-3"
          >
            <span class="font-show text-2xl text-locked">{{ letter }}:</span>
            <span class="font-show text-2xl truncate flex-1">{{ question.answers[letter] }}</span>
            <UBadge v-if="placeOf(letter)" color="success" variant="soft" :label="`${placeOf(letter)}`" :title="t('fastestFinger.ordinalHint')" />
          </div>
        </div>
        <p v-if="orderShown.length" class="text-center text-sm text-muted">
          {{ t("fastestFinger.correctOrder") }} <span class="font-show text-lg text-correct">{{ formatOrder(orderShown) }}</span>
          <template v-if="question.note && noteShown"> · {{ question.note }}</template>
        </p>
      </template>
      <div v-else class="py-6 flex flex-col items-center gap-2">
        <UIcon name="i-lucide-file-question" class="size-10 text-dimmed" />
        <p class="text-muted">{{ t("fastestFinger.none") }}</p>
      </div>

      <div v-if="inRound" class="rounded-lg border border-default p-4 space-y-3" data-testid="ff-players">
        <div class="flex items-center justify-between">
          <p class="text-sm font-semibold">{{ t("fastestFinger.players") }}</p>
          <p class="text-xs text-muted">{{ t("fastestFinger.answered", { answered, total: rows.length }) }}</p>
        </div>
        <p v-if="!rows.length" class="text-sm text-muted">
          {{ t("fastestFinger.noContestants") }}
        </p>
        <ul class="divide-y divide-default">
          <li v-for="row in fastestFirst" :key="row.id" class="flex items-center gap-3 py-1.5 text-sm">
            <UIcon
              :name="!row.answer ? 'i-lucide-circle-dashed' : !marksShown ? 'i-lucide-circle-check' : row.correct ? 'i-lucide-check' : 'i-lucide-x'"
              class="size-4 shrink-0"
              :class="!row.answer ? 'text-dimmed' : !marksShown ? 'text-muted' : row.correct ? 'text-correct' : 'text-error'"
            />
            <span class="flex-1 truncate font-medium">{{ row.name }}</span>
            <span v-if="row.answer && marksShown" class="font-show text-base text-muted">{{ formatOrder(row.answer) }}</span>
            <span class="w-16 text-right tabular-nums">{{ row.ms !== null ? formatTime(row.ms) : "—" }}</span>
            <UBadge
              v-if="marksShown && round.phase === 'results' && result.kind === 'winner' && result.id === row.id"
              color="success"
              :label="t('fastestFinger.fastest')"
            />
          </li>
        </ul>
        <UAlert
          v-if="round.phase === 'results' && result.kind !== 'winner'"
          color="warning"
          variant="soft"
          icon="i-lucide-triangle-alert"
          :description="result.kind === 'tie' ? t('fastestFinger.tieAlert') : t('fastestFinger.nobodyAlert')"
        />
      </div>

      <FastestFingerContestants v-else />
    </div>

    <template #footer>
      <UButton
        block
        size="xl"
        :color="fastestFingerStep.color"
        :variant="fastestFingerStep.run ? 'solid' : 'soft'"
        :icon="fastestFingerStep.icon"
        :disabled="!fastestFingerStep.run"
        class="py-4"
        data-testid="ff-next-step"
        @click="runPrimaryCue(fastestFingerStep.run)"
      >
        <span class="flex flex-col items-start leading-tight min-w-0">
          <span class="text-lg font-semibold">{{ fastestFingerStep.label }}</span>
          <span v-if="fastestFingerStep.detail" class="text-sm font-normal opacity-80 truncate max-w-[60ch]">
            {{ fastestFingerStep.detail }}
          </span>
        </span>
        <template #trailing>
          <UKbd v-if="fastestFingerStep.run" value="Space" class="ms-auto" />
        </template>
      </UButton>
    </template>

    <USlideover v-model:open="questionsOpen" :title="t('fastestFinger.questionsTitle')" :ui="{ content: 'max-w-xl' }">
      <template #body><FastestFingerQuestionsPanel /></template>
    </USlideover>
  </UCard>
</template>
