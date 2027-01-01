<script setup lang="ts">
// The small print for a setting, behind a question mark.
defineProps<{ text: string }>();
</script>

<template>
  <UPopover mode="hover" :open-delay="150">
    <UButton size="xs" color="neutral" variant="link" icon="i-lucide-circle-help" class="p-0.5" :aria-label="$t('common.help')" />
    <template #content>
      <p class="max-w-72 p-3 text-sm">{{ text }}</p>
    </template>
  </UPopover>
</template>
