<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { addLifeline, moveLifeline, removeLifeline, setLifelineHeld } from "@/state/actions";
import { LIFELINE_KINDS } from "@/types";
import { MAX_LIFELINES } from "@/lib/lifelines";
import { availableLifelines } from "./lifelines";

// The lifelines this show uses, in the order they appear everywhere. The same
// one can be there more than once.
const { t } = useI18n();

const full = computed(() => state.settings.lifelines.length >= MAX_LIFELINES);
const choices = computed(() => [
  LIFELINE_KINDS.map((kind) => ({ label: t(`lifelines.name.${kind}`), onSelect: () => addLifeline(kind) })),
]);
</script>

<template>
  <div class="space-y-3" data-testid="setup-lifelines">
    <ol v-if="availableLifelines.length" class="divide-y divide-default rounded-lg border border-default">
      <li
        v-for="(lifeline, index) in availableLifelines"
        :key="lifeline.id"
        class="flex items-center gap-3 px-3 py-1.5 text-sm"
        data-testid="lifeline-slot"
        :data-kind="lifeline.kind"
      >
        <span class="w-4 text-right font-show text-base text-locked">{{ index + 1 }}</span>
        <img :src="lifeline.image" alt="" class="h-7 w-auto" />
        <span class="flex-1 min-w-0 truncate font-semibold" :title="lifeline.label">{{ lifeline.label }}</span>
        <UCheckbox
          :model-value="!lifeline.held"
          :label="t('setup.fromStart')"
          @update:model-value="setLifelineHeld(lifeline.id, !$event)"
        />
        <div class="flex">
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-arrow-up"
            :disabled="index === 0"
            :aria-label="t('setup.lifelineUp', { lifeline: lifeline.label })"
            @click="moveLifeline(lifeline.id, -1)"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-arrow-down"
            :disabled="index === availableLifelines.length - 1"
            :aria-label="t('setup.lifelineDown', { lifeline: lifeline.label })"
            @click="moveLifeline(lifeline.id, 1)"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-x"
            :aria-label="t('setup.lifelineRemove', { lifeline: lifeline.label })"
            @click="removeLifeline(lifeline.id)"
          />
        </div>
      </li>
    </ol>
    <div class="flex items-center gap-3">
      <UDropdownMenu :items="choices" :disabled="full">
        <UButton
          size="sm"
          color="neutral"
          variant="outline"
          icon="i-lucide-circle-plus"
          :disabled="full"
          :label="t('setup.addLifeline')"
          data-testid="add-lifeline"
        />
      </UDropdownMenu>
      <span class="text-xs text-muted">{{ t("setup.lifelineCount", { count: availableLifelines.length, max: MAX_LIFELINES }) }}</span>
    </div>
  </div>
</template>
