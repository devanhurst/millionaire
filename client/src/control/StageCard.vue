<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { OPTION_LETTERS, type OptionLetter } from "@/types";
import { formatMoney } from "@/lib/money";
import { plainQuestion } from "@/lib/questionText";
import {
  lockAnswer,
  pullQuestion,
  questionPullable,
  lifelineHolding,
  lifelineUsedThisQuestion,
  switchingQuestion,
  toggleAnswerVisibility,
  unlockAnswer,
  toggleLifelinesShown,
  toggleQuestionValue,
  walkAway,
} from "@/state/actions";
import {
  alternateStep,
  answersLockable,
  lifelinesPlayable,
  nextStep,
  rulesActive,
} from "./useShowFlow";
import ConfirmModal from "./ConfirmModal.vue";
import LifelineControls from "./LifelineControls.vue";
import RulesControls from "./RulesControls.vue";
import { enabledLifelines } from "./lifelines";
import { hostAwaitsAnswer, secondAnswerToCome } from "@/lib/lifelines";
import { hideCorrect } from "./useHideCorrect";
import { runPrimaryCue } from "@/lib/primaryCue";

const { t } = useI18n();
const question = computed(() => state.question);
const current = computed(() => question.value.question);

type TileState = "hidden" | "eliminated" | "missed" | "shown" | "locked" | "correct" | "wrong";

function tileState(letter: OptionLetter): TileState {
  const q = question.value;
  const isCorrect = q.question?.correctAnswer === letter;
  if (q.doubleDip?.wrongAnswer === letter) return "missed";
  if (q.answerRevealed) {
    if (isCorrect) return "correct";
    if (q.lockedAnswer === letter) return "wrong";
  } else if (q.switchPhase === "revealed" && isCorrect) {
    return "correct";
  } else if (q.lockedAnswer === letter) {
    return "locked";
  }
  if (q.answerVisibility[letter]) return "shown";
  return lifelineUsedThisQuestion("fifty-fifty") ? "eliminated" : "hidden";
}

function clickTile(letter: OptionLetter) {
  const tile = tileState(letter);
  if (tile === "hidden") toggleAnswerVisibility(letter);
  else if (tile === "shown") lockAnswer(letter);
  else if (tile === "locked") unlockAnswer();
}

const TILE_CLASSES: Record<TileState, string> = {
  hidden: "border-dashed border-lozenge/40 bg-transparent text-muted hover:border-lozenge",
  eliminated: "border-transparent bg-elevated/30 text-dimmed line-through cursor-default",
  missed: "border-transparent bg-elevated/30 text-dimmed line-through cursor-default",
  shown: "border-lozenge bg-stage-900 text-highlighted hover:border-locked hover:ring-2 hover:ring-locked/30",
  locked: "border-locked bg-locked text-black",
  correct: "border-correct bg-correct text-black",
  wrong: "border-locked bg-locked/25 text-highlighted",
};

const walkAwayOpen = ref(false);
const canWalkAway = computed(
  () => !!current.value && !question.value.answerRevealed && !question.value.lockedAnswer && !question.value.walkedAway && !question.value.doubleDip && !lifelineHolding(),
);

const pullOpen = ref(false);

// With the correct answer hidden, the page follows the host screen: nothing
// marks it until an answer is locked in or the contestant walks away, or until
// the reveal if the host has been asked.
const awaitsAnswer = computed(() => hideCorrect.value && hostAwaitsAnswer(question.value));
const markCorrect = computed(
  () =>
    !question.value.answerRevealed &&
    !awaitsAnswer.value &&
    question.value.switchPhase !== "revealed" &&
    (!hideCorrect.value || question.value.lockedAnswer !== null || question.value.walkedAway || switchingQuestion()),
);
// With a second answer to come, a wrong first one only goes unmarked.
const marked = (letter: OptionLetter) =>
  current.value?.correctAnswer === letter &&
  markCorrect.value &&
  (!hideCorrect.value || !secondAnswerToCome(question.value) || question.value.lockedAnswer === letter);
// Like the host screen, the answer note shows once an answer is locked in, but
// for the first of Double Dip's two.
const answerNoteShown = computed(
  () => !!current.value?.answerNote && !awaitsAnswer.value && !secondAnswerToCome(question.value) && (question.value.answerRevealed || question.value.lockedAnswer !== null || switchingQuestion()),
);
</script>

<template>
  <UCard :ui="{ body: 'p-0 sm:p-0' }">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <UBadge
            v-if="current"
            color="primary"
            variant="subtle"
            size="lg"
            class="font-show text-lg tabular-nums"
          >
            {{ t("stage.header", { number: current.number, value: formatMoney(current.value) }) }}
          </UBadge>
          <span v-else-if="!rulesActive" class="text-sm text-muted">{{ t("stage.noQuestion") }}</span>
          <UBadge
            v-if="question.walkedAway && !question.answerRevealed"
            color="warning"
            variant="subtle"
            icon="i-lucide-footprints"
          >
            {{ t("stage.walkedAway") }}
          </UBadge>
          <UBadge v-if="question.switchPhase" color="primary" variant="subtle" icon="i-lucide-refresh-cw">
            {{ t(question.switchPhase === "switched" ? "stage.switched" : "stage.switching") }}
          </UBadge>
          <UBadge v-if="question.doubleDip" color="primary" variant="subtle">
            {{ t(question.doubleDip.wrongAnswer ? "stage.secondAnswer" : "stage.firstAnswer") }}
          </UBadge>
          <UBadge v-if="current?.safety" color="secondary" variant="outline" icon="i-lucide-shield-check">
            {{ t("stage.safeHaven") }}
          </UBadge>
        </div>
        <div class="flex items-center gap-1">
          <UButton
            v-if="lifelinesPlayable && enabledLifelines.length"
            color="neutral"
            :variant="state.presentation.lifelinesShown ? 'soft' : 'ghost'"
            icon="i-lucide-life-buoy"
            :label="state.presentation.lifelinesShown ? t('stage.hideLifelines') : t('stage.showLifelines')"
            :title="t('stage.lifelinesHint')"
            :aria-pressed="state.presentation.lifelinesShown"
            data-testid="toggle-lifelines"
            @click="toggleLifelinesShown()"
          />
          <UButton
            v-if="current && !question.answerRevealed && !question.walkedAway"
            color="neutral"
            :variant="state.presentation.valueShown ? 'soft' : 'ghost'"
            icon="i-lucide-badge-dollar-sign"
            :label="state.presentation.valueShown ? t('stage.hideValue') : t('stage.showValue')"
            :title="t('stage.valueHint')"
            :aria-pressed="state.presentation.valueShown"
            data-testid="toggle-value"
            @click="toggleQuestionValue()"
          />
          <UButton
            v-if="questionPullable()"
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            :label="t('common.pull')"
            :title="t('stage.pullHint')"
            data-testid="pull"
            @click="pullOpen = true"
          />
        </div>
      </div>
    </template>

    <div class="p-4 sm:p-6 space-y-5">
      <template v-if="current">
        <p class="font-show text-2xl sm:text-3xl leading-snug text-center text-highlighted text-balance">
          {{ plainQuestion(current.text) }}
        </p>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            v-for="letter in OPTION_LETTERS"
            :key="letter"
            type="button"
            class="group relative flex items-center gap-3 rounded-full border-2 px-6 py-3 text-left transition-colors"
            :class="TILE_CLASSES[tileState(letter)]"
            :disabled="!answersLockable && tileState(letter) !== 'hidden'"
            :data-answer="letter"
            :data-state="tileState(letter)"
            @click="clickTile(letter)"
          >
            <span
              class="font-show text-2xl"
              :class="['locked', 'correct'].includes(tileState(letter)) ? 'text-black' : 'text-locked'"
            >
              {{ letter }}:
            </span>
            <span class="font-show text-2xl truncate flex-1">{{ current.answers[letter] }}</span>
            <UIcon
              v-if="marked(letter)"
              name="i-lucide-check"
              class="size-5 text-correct shrink-0"
              :class="{ 'text-black/70': tileState(letter) === 'locked' }"
              :title="t('stage.correctMark')"
            />
            <span class="absolute -bottom-2 right-6 text-[10px] uppercase tracking-wider bg-default px-1.5 rounded text-muted opacity-0 group-hover:opacity-100 transition-opacity">
              {{ t(`stage.tile.${tileState(letter)}`) }}
            </span>
            <UButton
              v-if="tileState(letter) === 'shown' && !question.lockedAnswer"
              as="span"
              size="xs"
              color="neutral"
              variant="link"
              icon="i-lucide-eye-off"
              class="opacity-0 group-hover:opacity-100"
              :aria-label="t('stage.hideAnswer')"
              @click.stop="toggleAnswerVisibility(letter)"
            />
          </button>
        </div>

        <div
          v-if="current.questionNote || answerNoteShown"
          class="grid gap-3"
          :class="current.questionNote && answerNoteShown ? 'md:grid-cols-2' : ''"
        >
          <UAlert
            v-if="current.questionNote"
            color="secondary"
            variant="soft"
            icon="i-lucide-notebook-pen"
            :title="t('common.questionNote')"
            :description="current.questionNote"
          />
          <UAlert
            v-if="answerNoteShown"
            color="success"
            variant="soft"
            icon="i-lucide-message-square-quote"
            :title="t('common.answerNote')"
            :description="current.answerNote"
          />
        </div>

      </template>

      <RulesControls v-else-if="rulesActive" />

      <div v-else class="py-6 flex flex-col items-center gap-2">
        <UIcon name="i-lucide-tv-minimal" class="size-10 text-dimmed" />
        <p class="text-muted">
          {{ state.game.over ? t("stage.gameOver") : t("stage.clear") }}
        </p>
      </div>

      <LifelineControls v-if="!rulesActive" />
    </div>

    <template #footer>
      <div class="flex gap-3">
        <UButton
          block
          size="xl"
          :color="nextStep.color"
          :variant="nextStep.run ? 'solid' : 'soft'"
          :icon="nextStep.icon"
          :disabled="!nextStep.run"
          class="py-4 flex-1 min-w-0"
          data-testid="next-step"
          @click="runPrimaryCue(nextStep.run)"
        >
          <span class="flex flex-col items-start leading-tight">
            <span class="text-lg font-semibold">{{ nextStep.label }}</span>
            <span v-if="nextStep.detail" class="text-sm font-normal opacity-80 truncate max-w-[60ch]">
              {{ nextStep.detail }}
            </span>
          </span>
          <template #trailing>
            <UKbd v-if="nextStep.run" value="Space" class="ms-auto" />
          </template>
        </UButton>
        <UButton
          v-if="canWalkAway"
          size="xl"
          color="neutral"
          variant="outline"
          icon="i-lucide-footprints"
          :title="t('stage.walkAwayHint')"
          class="py-4 shrink-0"
          data-testid="walk-away"
          @click="walkAwayOpen = true"
        >
          <span class="text-lg font-semibold">{{ t("stage.walkAway") }}</span>
        </UButton>
        <UButton
          v-if="alternateStep"
          size="xl"
          :color="alternateStep.color"
          variant="outline"
          :icon="alternateStep.icon"
          class="py-4 shrink-0"
          data-testid="alternate-step"
          @click="alternateStep.run?.()"
        >
          <span class="text-lg font-semibold">{{ alternateStep.label }}</span>
        </UButton>
      </div>
    </template>

    <ConfirmModal
      v-model:open="walkAwayOpen"
      :title="t('stage.walkAwayConfirm')"
      :description="t('stage.walkAwayConfirmHint')"
      :label="t('stage.walkAway')"
      icon="i-lucide-footprints"
      color="warning"
      @confirm="walkAway()"
    />
    <ConfirmModal
      v-model:open="pullOpen"
      :title="t('stage.pullConfirm')"
      :description="t('stage.pullConfirmHint')"
      :label="t('common.pull')"
      icon="i-lucide-trash-2"
      @confirm="pullQuestion()"
    />
  </UCard>
</template>
