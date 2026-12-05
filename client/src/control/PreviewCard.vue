<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { hideCorrect } from "./useHideCorrect";

// The host screen shows every answer and whether the locked one is right, so
// it is off while answers are hidden.
const views = computed(() => [
  { value: "program", label: "Program", icon: "i-lucide-clapperboard" },
  { value: "host-screen", label: "Host", icon: "i-lucide-mic-vocal", disabled: hideCorrect.value },
  { value: "player-screen", label: "Player", icon: "i-lucide-user" },
]);

const STORAGE_KEY = "millionaire:control:preview";
const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
const view = ref<string>(saved.view ?? "program");
const collapsed = ref<boolean>(saved.collapsed ?? false);
watch(
  hideCorrect,
  (hidden) => {
    if (hidden && view.value === "host-screen") view.value = "program";
  },
  { immediate: true },
);
watch([view, collapsed], () =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ view: view.value, collapsed: collapsed.value })),
);

// The graphics are laid out for 1920×1080, so the frame renders at that size
// and is scaled down to fit the card.
const frame = ref<HTMLElement | null>(null);
const scale = ref(0.25);
let observer: ResizeObserver | null = null;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => (scale.value = entry.contentRect.width / 1920));
  watch(
    frame,
    (element) => {
      observer?.disconnect();
      if (element) observer?.observe(element);
    },
    { immediate: true },
  );
});
onBeforeUnmount(() => observer?.disconnect());

const openWindow = () => window.open(`/view/${view.value}`, `millionaire-${view.value}`, "width=960,height=540");
</script>

<template>
  <UCard :ui="{ header: 'px-3 py-2 sm:px-3', body: 'p-0 sm:p-0' }">
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <UTabs v-model="view" :items="views" size="xs" variant="pill" :content="false" />
        <div class="flex items-center">
          <UButton
            icon="i-lucide-external-link"
            size="xs"
            color="neutral"
            variant="ghost"
            aria-label="Open in a new window"
            @click="openWindow"
          />
          <UButton
            :icon="collapsed ? 'i-lucide-chevron-down' : 'i-lucide-chevron-up'"
            size="xs"
            color="neutral"
            variant="ghost"
            :aria-label="collapsed ? 'Show preview' : 'Hide preview'"
            @click="collapsed = !collapsed"
          />
        </div>
      </div>
    </template>
    <div v-if="!collapsed" ref="frame" class="relative w-full overflow-hidden bg-black" style="aspect-ratio: 16 / 9">
      <iframe
        :key="view"
        :src="`/view/${view}?preview`"
        title="Preview"
        class="absolute top-0 left-0 border-0 origin-top-left pointer-events-none"
        :style="{ width: '1920px', height: '1080px', transform: `scale(${scale})` }"
      />
    </div>
  </UCard>
</template>
