<script setup lang="ts">
import { computed, ref } from "vue";
import { state } from "@/state/store";
import { formatMoney, formatRung } from "@/lib/money";
import { ladderStats } from "@/lib/ladderStats";
import { pingLifeline, setContestant, setCorrectAnswers, setLifelineEnabled, toggleLifeline, toggleMoneyTree } from "@/state/actions";
import { LIFELINES } from "./lifelines";
import ValueInput from "./ValueInput.vue";

// Swaps each rung's value for a box, so values can be set right on the ladder.
const editingValues = ref(false);

// Top of the ladder first, as on screen.
const rungs = computed(() =>
  state.questionStack.map((question, index) => ({ question, number: index + 1 })).reverse(),
);

const onScreen = computed(() => state.question.question?.number ?? null);
const won = computed(() => state.game.correctAnswers);
const stats = computed(() => ladderStats(state.questionStack, won.value));
</script>

<template>
  <UCard :ui="{ body: 'p-2 sm:p-2' }">
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold flex items-center gap-2">
          <UIcon name="i-lucide-trophy" class="size-5" /> {{ $t("ladder.title") }}
        </h2>
        <UButton
          size="xs"
          color="neutral"
          :variant="editingValues ? 'solid' : 'ghost'"
          icon="i-lucide-pencil"
          :label="$t('ladder.values')"
          data-testid="edit-values"
          @click="editingValues = !editingValues"
        />
        <USwitch
          :model-value="state.presentation.moneyTreeVisible"
          :label="$t('ladder.onScreen')"
          size="sm"
          @update:model-value="toggleMoneyTree()"
        />
      </div>
      <UInput
        class="mt-3 w-full"
        size="sm"
        icon="i-lucide-user-round"
        :placeholder="$t('ladder.contestantPlaceholder')"
        :title="$t('ladder.contestantHint')"
        :model-value="state.game.contestant"
        data-testid="contestant"
        @update:model-value="setContestant(String($event))"
      />
      <div class="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div class="rounded-md bg-elevated px-2 py-1.5">
          <div class="text-muted flex items-center gap-1"><UIcon name="i-lucide-wallet" /> {{ $t("ladder.banked") }}</div>
          <div class="font-show text-xl tabular-nums" data-testid="banked">{{ formatMoney(stats.banked) }}</div>
        </div>
        <div class="rounded-md bg-elevated px-2 py-1.5">
          <div class="text-muted flex items-center gap-1"><UIcon name="i-lucide-arrow-up" /> {{ $t("ladder.toGo") }}</div>
          <div class="font-show text-xl tabular-nums" data-testid="questions-away">
            {{ $t("ladder.questionsAway", { count: stats.questionsAway }, stats.questionsAway) }}
          </div>
        </div>
      </div>
      <div class="mt-2 grid grid-cols-3 gap-2 text-xs">
        <div class="rounded-md bg-elevated px-2 py-1.5 border-l-2 border-correct">
          <div class="text-muted flex items-center gap-1"><UIcon name="i-lucide-check" /> {{ $t("ladder.ifRight") }}</div>
          <div class="font-show text-lg tabular-nums text-correct" data-testid="playing-for">
            {{ stats.playingFor === undefined ? "—" : formatMoney(stats.playingFor) }}
          </div>
        </div>
        <div class="rounded-md bg-elevated px-2 py-1.5 border-l-2 border-error">
          <div class="text-muted flex items-center gap-1"><UIcon name="i-lucide-x" /> {{ $t("ladder.ifWrong") }}</div>
          <div class="font-show text-lg tabular-nums" data-testid="guaranteed">{{ formatMoney(stats.guaranteed) }}</div>
        </div>
        <div class="rounded-md bg-elevated px-2 py-1.5 border-l-2 border-lozenge">
          <div class="text-muted flex items-center gap-1"><UIcon name="i-lucide-arrow-down" /> {{ $t("ladder.atRisk") }}</div>
          <div class="font-show text-lg tabular-nums text-error" data-testid="at-risk">{{ formatMoney(stats.atRisk) }}</div>
        </div>
      </div>
    </template>

    <ol class="space-y-0.5" data-testid="ladder">
      <li
        v-for="{ question, number } in rungs"
        :key="number"
        class="group flex items-center gap-2 rounded px-2 py-0.5 font-show text-base tabular-nums"
        :class="{
          'bg-locked text-black': number === onScreen,
          'bg-primary/15 text-highlighted': number !== onScreen && number === won + 1 && !state.game.over,
          'text-muted': number <= won && !question.safety && number !== onScreen,
          'text-white font-semibold ring-1 ring-inset ring-secondary/50': question.safety && number !== onScreen,
          'bg-secondary/10': question.safety && number !== onScreen && !(number === won + 1 && !state.game.over),
        }"
      >
        <span class="w-6 text-right" :class="number === onScreen ? 'text-black/70' : 'text-locked'">{{ number }}</span>
        <UIcon
          :name="
            question.safety
              ? number <= won
                ? 'i-lucide-shield-check'
                : 'i-lucide-shield'
              : number <= won
                ? 'i-lucide-check'
                : 'i-lucide-dot'
          "
          class="size-4 shrink-0"
          :class="number <= won ? 'text-correct' : question.safety ? 'text-secondary' : 'text-dimmed'"
        />
        <span class="flex-1">{{ formatRung(question.value, number === state.questionStack.length) }}</span>
        <ValueInput
          v-if="editingValues"
          :index="number - 1"
          :value="question.value"
          class="!w-28 text-black"
        />
        <UBadge
          v-if="question.safety && number <= won"
          size="sm"
          color="secondary"
          variant="subtle"
          :label="$t('ladder.secured')"
          class="font-sans"
        />
        <UButton
          v-if="number !== onScreen"
          size="xs"
          color="neutral"
          variant="ghost"
          class="opacity-0 group-hover:opacity-100 font-sans"
          :label="$t('ladder.playFromHere')"
          @click="setCorrectAnswers(number - 1)"
        />
      </li>
    </ol>

    <template #footer>
      <div class="space-y-2">
        <div v-for="lifeline in LIFELINES" :key="lifeline.id" class="flex items-center gap-2">
          <UButton
            size="xs"
            :color="state.game.lifelinesEnabled[lifeline.id] ? 'neutral' : 'primary'"
            variant="ghost"
            :icon="state.game.lifelinesEnabled[lifeline.id] ? 'i-lucide-circle-minus' : 'i-lucide-circle-plus'"
            :title="$t(state.game.lifelinesEnabled[lifeline.id] ? 'ladder.disable' : 'ladder.enable', { lifeline: lifeline.label })"
            :aria-label="$t(state.game.lifelinesEnabled[lifeline.id] ? 'ladder.disable' : 'ladder.enable', { lifeline: lifeline.label })"
            :data-enable="lifeline.id"
            @click="setLifelineEnabled(lifeline.id, !state.game.lifelinesEnabled[lifeline.id])"
          />
          <img
            :src="state.game.lifelines[lifeline.id] ? lifeline.image : lifeline.usedImage"
            alt=""
            class="h-6 w-auto"
            :class="{ 'opacity-40': !state.game.lifelinesEnabled[lifeline.id] }"
          />
          <span class="flex-1 text-sm" :class="{ 'text-muted': !state.game.lifelinesEnabled[lifeline.id] }">{{ lifeline.label }}</span>
          <span v-if="!state.game.lifelinesEnabled[lifeline.id]" class="text-xs text-muted">{{ $t("ladder.notInGame") }}</span>
          <UButton
            v-if="state.game.lifelinesEnabled[lifeline.id]"
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-bell-ring"
            :disabled="!state.game.lifelines[lifeline.id]"
            :title="$t('ladder.pingHint')"
            :aria-label="$t('ladder.ping')"
            @click="pingLifeline(lifeline.id)"
          />
          <USwitch
            v-if="state.game.lifelinesEnabled[lifeline.id]"
            :model-value="state.game.lifelines[lifeline.id]"
            size="sm"
            :aria-label="$t('ladder.available', { lifeline: lifeline.label })"
            @update:model-value="toggleLifeline(lifeline.id)"
          />
        </div>
      </div>
    </template>
  </UCard>
</template>
