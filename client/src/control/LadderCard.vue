<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { formatMoney } from "@/lib/money";
import { pingLifeline, setCorrectAnswers, toggleLifeline, toggleMoneyTree } from "@/state/actions";
import { LIFELINES } from "./lifelines";

// Top of the ladder first, as on screen.
const rungs = computed(() =>
  state.questionStack.map((question, index) => ({ question, number: index + 1 })).reverse(),
);

const onScreen = computed(() => state.question.question?.number ?? null);
const won = computed(() => state.game.correctAnswers);
const guaranteed = computed(() => {
  const safeties = state.questionStack.slice(0, won.value).filter((question) => question.safety);
  return safeties.at(-1)?.value ?? 0;
});
</script>

<template>
  <UCard :ui="{ body: 'p-2 sm:p-2' }">
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold flex items-center gap-2">
          <UIcon name="i-lucide-trophy" class="size-5" /> Money tree
        </h2>
        <USwitch
          :model-value="state.presentation.moneyTreeVisible"
          label="On screen"
          size="sm"
          @update:model-value="toggleMoneyTree()"
        />
      </div>
      <div class="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div class="rounded-md bg-elevated px-2 py-1.5">
          <div class="text-muted">Banked</div>
          <div class="font-show text-xl tabular-nums" data-testid="banked">
            {{ won ? formatMoney(state.questionStack[won - 1]?.value ?? 0) : "$0" }}
          </div>
        </div>
        <div class="rounded-md bg-elevated px-2 py-1.5">
          <div class="text-muted">Guaranteed</div>
          <div class="font-show text-xl tabular-nums">{{ formatMoney(guaranteed) }}</div>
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
          'text-muted': number <= won && number !== onScreen,
          'text-white': question.safety && number > won && number !== onScreen,
        }"
      >
        <span class="w-6 text-right" :class="number === onScreen ? 'text-black/70' : 'text-locked'">{{ number }}</span>
        <UIcon
          :name="number <= won ? 'i-lucide-check' : question.safety ? 'i-lucide-shield' : 'i-lucide-dot'"
          class="size-4 shrink-0"
          :class="number <= won ? 'text-correct' : question.safety ? 'text-secondary' : 'text-dimmed'"
        />
        <span class="flex-1">{{ formatMoney(question.value) }}</span>
        <UButton
          v-if="number !== onScreen"
          size="xs"
          color="neutral"
          variant="ghost"
          class="opacity-0 group-hover:opacity-100 font-sans"
          label="Play from here"
          @click="setCorrectAnswers(number - 1)"
        />
      </li>
    </ol>

    <template #footer>
      <div class="space-y-2">
        <div v-for="lifeline in LIFELINES" :key="lifeline.id" class="flex items-center gap-2">
          <img
            :src="state.game.lifelines[lifeline.id] ? lifeline.image : lifeline.usedImage"
            alt=""
            class="h-6 w-auto"
          />
          <span class="flex-1 text-sm">{{ lifeline.label }}</span>
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-bell-ring"
            :disabled="!state.game.lifelines[lifeline.id]"
            title="Flash it on the money tree"
            aria-label="Ping"
            @click="pingLifeline(lifeline.id)"
          />
          <USwitch
            :model-value="state.game.lifelines[lifeline.id]"
            size="sm"
            :aria-label="`${lifeline.label} available`"
            @update:model-value="toggleLifeline(lifeline.id)"
          />
        </div>
      </div>
    </template>
  </UCard>
</template>
