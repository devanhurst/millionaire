<script setup lang="ts">
import { setQuestionValue } from "@/state/actions";

// A small number box that sets one question's value on the ladder, cents
// included, without opening the question editor.
defineProps<{ index: number; value: number }>();
</script>

<template>
  <UInputNumber
    :model-value="value"
    :min="0"
    :step="100"
    :step-snapping="false"
    :format-options="{ minimumFractionDigits: 0, maximumFractionDigits: 2 }"
    size="xs"
    class="w-32 font-sans"
    :increment="false"
    :decrement="false"
    :aria-label="$t('editor.valueAria')"
    data-testid="value-input"
    @update:model-value="(v: number | null | undefined) => v != null && setQuestionValue(index, v)"
  />
</template>
