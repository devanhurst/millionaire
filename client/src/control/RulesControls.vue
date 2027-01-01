<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { formatMoney } from "@/lib/money";
import {
  climbMoneyTree,
  clearRulesTree,
  pingLifeline,
  rulesSafeHavens,
  showRulesSafeHaven,
} from "@/state/actions";
import { enabledLifelines } from "./lifelines";

const { t } = useI18n();

// Explain the Rules: everything the host may point to, playable in any order
// or not at all.
const rules = computed(() => state.presentation.rules);
const top = computed(() => state.questionStack[state.questionStack.length - 1]);
const havens = computed(() => rulesSafeHavens());
const treeShowing = computed(() => rules.value.climbStartedAt !== null || rules.value.safeHaven !== null);

const buttonClass = (current: boolean) =>
  current
    ? "border-primary bg-primary/10"
    : "border-default hover:border-primary hover:bg-elevated";
</script>

<template>
  <div class="space-y-5" data-testid="rules-controls">
    <div class="flex items-center gap-2">
      <UIcon name="i-lucide-book-open" class="size-5 text-secondary" />
      <h3 class="font-semibold">{{ t("rules.title") }}</h3>
      <span class="text-sm text-muted">{{ t("rules.hint") }}</span>
    </div>

    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <h4 class="text-xs uppercase tracking-wider text-muted">{{ t("ladder.title") }}</h4>
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-lucide-eraser"
          :label="t('rules.clearTree')"
          :disabled="!treeShowing"
          @click="clearRulesTree()"
        />
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          class="flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors"
          :class="buttonClass(rules.climbStartedAt !== null)"
          data-rules="climb"
          @click="climbMoneyTree()"
        >
          <UIcon name="i-lucide-trending-up" class="size-6 text-primary shrink-0" />
          <span class="min-w-0">
            <span class="block text-sm font-semibold">{{ t("rules.climb") }}</span>
            <span class="block text-xs text-muted truncate">
              {{ t("rules.away", { count: state.questionStack.length, value: formatMoney(top?.value ?? 0) }, state.questionStack.length) }}
            </span>
          </span>
        </button>
        <button
          v-for="haven in havens"
          :key="haven.number"
          type="button"
          class="flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors"
          :class="buttonClass(rules.safeHaven === haven.number)"
          :data-rules="`safe-haven-${haven.number}`"
          @click="showRulesSafeHaven(haven.number)"
        >
          <UIcon name="i-lucide-shield-check" class="size-6 text-secondary shrink-0" />
          <span class="min-w-0">
            <span class="block text-sm font-semibold font-show">{{ formatMoney(haven.value) }}</span>
            <span class="block text-xs text-muted">{{ t("rules.safeHaven", { number: haven.number }) }}</span>
          </span>
        </button>
      </div>
    </div>

    <div class="space-y-2">
      <h4 class="text-xs uppercase tracking-wider text-muted">{{ t("rules.lifelines") }}</h4>
      <div class="grid gap-3" :class="enabledLifelines.length > 3 ? 'grid-cols-2' : 'grid-cols-3'">
        <button
          v-for="lifeline in enabledLifelines"
          :key="lifeline.id"
          type="button"
          class="flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors border-default hover:border-primary hover:bg-elevated disabled:opacity-40 disabled:cursor-default disabled:hover:border-default disabled:hover:bg-transparent"
          :disabled="!state.game.lifelines[lifeline.id]"
          :data-ping="lifeline.id"
          @click="pingLifeline(lifeline.id)"
        >
          <img :src="lifeline.image" alt="" class="h-9 w-auto" />
          <span class="flex-1 min-w-0">
            <span class="block text-sm font-semibold truncate">{{ lifeline.label }}</span>
            <span class="block text-xs text-muted">{{ t("rules.pingIt") }}</span>
          </span>
          <UIcon name="i-lucide-bell-ring" class="size-4 text-muted shrink-0" />
        </button>
      </div>
    </div>
  </div>
</template>
