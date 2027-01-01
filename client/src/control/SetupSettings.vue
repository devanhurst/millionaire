<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { sanitizeMillionaireTitle, setCurrencySymbol, setFormat, setLifelineAvailable, setMillionaireTitle } from "@/state/actions";
import { setTimeLimit } from "@/state/fastestFinger";
import { DEFAULT_MILLIONAIRE_TITLE, MAX_MILLIONAIRE_TITLE_LENGTH } from "@/state/defaults";
import { formatMoney } from "@/lib/money";
import { FORMATS } from "@/lib/rounds";
import { hideCorrect } from "./useHideCorrect";
import { LIFELINES } from "./lifelines";
import ConfirmModal from "./ConfirmModal.vue";
import HelpTip from "./HelpTip.vue";

// Settings chosen before a show and kept from game to game.
const { t } = useI18n();

const formatItems = computed(() =>
  FORMATS.map((format) => ({ label: t("questions.formatItem", { count: format.length }), value: format.length })),
);

// Changing it starts a new game and can drop questions, so it always asks.
const newFormat = ref<number | null>(null);
const confirming = computed({
  get: () => newFormat.value !== null,
  set: (open) => {
    if (!open) newFormat.value = null;
  },
});

function chooseFormat(length: number) {
  if (length !== state.questionStack.length) newFormat.value = length;
}

function onTitleInput(event: Event) {
  const input = event.target as HTMLInputElement | null;
  if (!input) return;
  const cleaned = sanitizeMillionaireTitle(input.value);
  if (input.value !== cleaned) input.value = cleaned;
  setMillionaireTitle(cleaned);
}
</script>

<template>
  <div class="divide-y divide-default [&>*]:py-5 [&>*:first-child]:pt-0">
    <UFormField :label="t('questions.format')" orientation="horizontal">
      <template #label>
        <span class="inline-flex items-center gap-1">{{ t("questions.format") }} <HelpTip :text="t('setup.formatHint')" /></span>
      </template>
      <USelect
        :model-value="state.questionStack.length"
        :items="formatItems"
        class="w-56"
        data-testid="format"
        @update:model-value="chooseFormat(Number($event))"
      />
    </UFormField>
    <UFormField orientation="horizontal" :ui="{ root: 'items-start' }">
      <template #label>
        <span class="inline-flex items-center gap-1">{{ t("setup.lifelines") }} <HelpTip :text="t('setup.lifelinesHint')" /></span>
      </template>
      <ul class="w-56 space-y-3">
        <li v-for="lifeline in LIFELINES" :key="lifeline.id">
          <USwitch
            :model-value="state.settings.lifelinesAvailable[lifeline.id]"
            :label="lifeline.label"
            :data-testid="`available-${lifeline.id}`"
            @update:model-value="setLifelineAvailable(lifeline.id, $event)"
          />
        </li>
      </ul>
    </UFormField>
    <UFormField orientation="horizontal">
      <template #label>
        <span class="inline-flex items-center gap-1">{{ t("questions.currency") }} <HelpTip :text="t('questions.currencyHint')" /></span>
      </template>
      <template #description>{{ t("questions.currencyExample", { example: formatMoney(64000) }) }}</template>
      <UInput
        :model-value="state.settings.currencySymbol"
        placeholder="$"
        class="w-56"
        data-testid="currency"
        @update:model-value="setCurrencySymbol(String($event))"
      />
    </UFormField>
    <UFormField orientation="horizontal">
      <template #label>
        <span class="inline-flex items-center gap-1">{{ t("questions.millionaireTitle") }} <HelpTip :text="t('questions.millionaireTitleHint')" /></span>
      </template>
      <UInput
        :model-value="state.settings.millionaireTitle"
        :placeholder="DEFAULT_MILLIONAIRE_TITLE"
        :maxlength="MAX_MILLIONAIRE_TITLE_LENGTH"
        class="w-56"
        :ui="{ base: 'uppercase' }"
        data-testid="millionaire-title"
        @input="onTitleInput"
      />
    </UFormField>
    <UFormField :label="t('setup.fastestFingerSeconds')" orientation="horizontal">
      <UInputNumber
        :model-value="state.fastestFinger.timeLimit"
        :min="1"
        :max="120"
        class="w-56"
        :disabled="state.fastestFinger.phase !== 'idle'"
        data-testid="ff-seconds"
        @update:model-value="(value: number | null) => value && setTimeLimit(value)"
      />
    </UFormField>
    <UFormField orientation="horizontal">
      <template #label>
        <span class="inline-flex items-center gap-1">{{ t("setup.showCorrect") }} <HelpTip :text="t('setup.showCorrectHint')" /></span>
      </template>
      <USwitch
        :model-value="!hideCorrect"
        :aria-label="t('setup.showCorrect')"
        data-testid="show-correct"
        @update:model-value="hideCorrect = !$event"
      />
    </UFormField>

    <ConfirmModal
      v-model:open="confirming"
      :title="t('setup.confirmFormat', { count: newFormat ?? 0 })"
      :description="t(newFormat === 12 ? 'setup.confirmFormatCut' : 'setup.confirmFormatAdd')"
      :label="t('setup.confirmFormatLabel')"
      icon="i-lucide-rotate-ccw"
      @confirm="newFormat && setFormat(newFormat)"
    />
  </div>
</template>
