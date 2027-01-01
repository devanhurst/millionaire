<script setup lang="ts">
// Asks before something that can't be undone.
const open = defineModel<boolean>("open", { required: true });
defineProps<{ title: string; description: string; label: string; icon: string; color?: "error" | "warning" }>();
const emit = defineEmits<{ confirm: [] }>();

function confirm() {
  // First, as closing may clear what was being asked about.
  emit("confirm");
  open.value = false;
}
</script>

<template>
  <UModal v-model:open="open" :title="title" :description="description">
    <template #footer>
      <div class="flex justify-end gap-2 w-full">
        <UButton color="neutral" variant="ghost" :label="$t('common.cancel')" @click="open = false" />
        <UButton :color="color ?? 'error'" :icon="icon" :label="label" data-testid="confirm" @click="confirm()" />
      </div>
    </template>
  </UModal>
</template>
