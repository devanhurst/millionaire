<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { OPTION_LETTERS, type OptionLetter } from "@/types";
import { formatMoney } from "@/lib/money";
import {
  killQuestion,
  lockAnswer,
  showAllAnswers,
  toggleAnswerVisibility,
  walkAway,
} from "@/state/actions";
import {
  alternateStep,
  safetyNetStep,
  answersLockable,
  lifelineUsedThisQuestion,
  nextHiddenAnswer,
  nextStep,
  rulesActive,
} from "./useShowFlow";
import LifelineControls from "./LifelineControls.vue";
import RulesControls from "./RulesControls.vue";
import { hideCorrect } from "./useHideCorrect";

const question = computed(() => state.question);
const current = computed(() => question.value.question);

type TileState = "hidden" | "eliminated" | "shown" | "locked" | "correct" | "wrong";

function tileState(letter: OptionLetter): TileState {
  const q = question.value;
  const isCorrect = q.question?.correctAnswer === letter;
  if (q.answerRevealed) {
    if (isCorrect) return "correct";
    if (q.lockedAnswer === letter) return "wrong";
  } else if (q.lockedAnswer === letter) {
    return "locked";
  }
  if (q.answerVisibility[letter]) return "shown";
  return lifelineUsedThisQuestion("fifty-fifty") ? "eliminated" : "hidden";
}

function clickTile(letter: OptionLetter) {
  const tile = tileState(letter);
  if (tile === "hidden") toggleAnswerVisibility(letter);
  else if (tile === "shown" || tile === "locked") lockAnswer(letter);
}

const TILE_CLASSES: Record<TileState, string> = {
  hidden: "border-dashed border-lozenge/40 bg-transparent text-muted hover:border-lozenge",
  eliminated: "border-transparent bg-elevated/30 text-dimmed line-through cursor-default",
  shown: "border-lozenge bg-stage-900 text-highlighted hover:border-locked hover:ring-2 hover:ring-locked/30",
  locked: "border-locked bg-locked text-black",
  correct: "border-correct bg-correct text-black",
  wrong: "border-locked bg-locked/25 text-highlighted",
};

const TILE_HINTS: Record<TileState, string> = {
  hidden: "Click to show",
  eliminated: "Removed by 50:50",
  shown: "Click to lock in",
  locked: "Locked in",
  correct: "Correct",
  wrong: "Wrong",
};

const anyHidden = computed(() => nextHiddenAnswer.value !== null);

// With the correct answer hidden, the page follows the host screen: nothing
// marks it until an answer is locked in.
const markCorrect = computed(
  () => !question.value.answerRevealed && (!hideCorrect.value || question.value.lockedAnswer !== null),
);
// Like the host screen, the answer note shows once an answer is locked in.
const answerNoteShown = computed(
  () => !!current.value?.answerNote && (question.value.answerRevealed || question.value.lockedAnswer !== null),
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
            Q{{ current.number }} · {{ formatMoney(current.value) }}
          </UBadge>
          <span v-else-if="!rulesActive" class="text-sm text-muted">No question on screen</span>
          <UBadge
            v-if="question.walkedAway && !question.answerRevealed"
            color="warning"
            variant="subtle"
            icon="i-lucide-footprints"
          >
            Walked away
          </UBadge>
          <UBadge v-if="current?.safety" color="secondary" variant="outline" icon="i-lucide-shield-check">
            Safe haven
          </UBadge>
        </div>
        <div class="flex items-center gap-1">
          <UButton
            v-if="current && anyHidden"
            color="neutral"
            variant="ghost"
            icon="i-lucide-eye"
            label="Show all"
            @click="showAllAnswers()"
          />
          <UButton
            v-if="current && !question.answerRevealed && !question.lockedAnswer && !question.walkedAway"
            color="neutral"
            variant="ghost"
            icon="i-lucide-footprints"
            label="Walk away"
            title="Fade the music out. Reveal the answer after, with no sound. Ends the game."
            @click="walkAway()"
          />
          <UButton
            v-if="current && !question.answerRevealed"
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            label="Pull"
            title="Take the question off screen"
            @click="killQuestion()"
          />
        </div>
      </div>
    </template>

    <div class="p-4 sm:p-6 space-y-5">
      <template v-if="current">
        <p class="font-show text-2xl sm:text-3xl leading-snug text-center text-highlighted text-balance">
          {{ current.text }}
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
              v-if="current.correctAnswer === letter && markCorrect"
              name="i-lucide-check"
              class="size-5 text-correct shrink-0"
              :class="{ 'text-black/70': tileState(letter) === 'locked' }"
              title="Correct answer (only you see this)"
            />
            <span class="absolute -bottom-2 right-6 text-[10px] uppercase tracking-wider bg-default px-1.5 rounded text-muted opacity-0 group-hover:opacity-100 transition-opacity">
              {{ TILE_HINTS[tileState(letter)] }}
            </span>
            <UButton
              v-if="tileState(letter) === 'shown' && !question.lockedAnswer"
              as="span"
              size="xs"
              color="neutral"
              variant="link"
              icon="i-lucide-eye-off"
              class="opacity-0 group-hover:opacity-100"
              aria-label="Hide this answer"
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
            title="Question note"
            :description="current.questionNote"
          />
          <UAlert
            v-if="answerNoteShown"
            color="success"
            variant="soft"
            icon="i-lucide-message-square-quote"
            title="Answer note"
            :description="current.answerNote"
          />
        </div>

        <LifelineControls />
      </template>

      <RulesControls v-else-if="rulesActive" />

      <div v-else class="py-10 flex flex-col items-center gap-2">
        <UIcon name="i-lucide-tv-minimal" class="size-10 text-dimmed" />
        <p class="text-muted">
          {{ state.game.over ? "The game is over." : "The stage is clear." }}
        </p>
      </div>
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
          @click="nextStep.run?.()"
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
          v-if="safetyNetStep"
          size="xl"
          :color="safetyNetStep.color"
          :variant="safetyNetStep.label.startsWith('Make') ? 'outline' : 'soft'"
          :icon="safetyNetStep.icon"
          class="py-4 shrink-0"
          data-testid="safety-net-step"
          @click="safetyNetStep.run?.()"
        >
          <span class="flex flex-col items-start leading-tight">
            <span class="text-lg font-semibold">{{ safetyNetStep.label }}</span>
            <span class="text-sm font-normal opacity-80">{{ safetyNetStep.detail }}</span>
          </span>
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
  </UCard>
</template>
