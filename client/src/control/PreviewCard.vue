<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { readPreviewMuted, writePreviewMuted } from "@/lib/previewMute";

const { t } = useI18n();

const STORAGE_KEY = "millionaire:control:preview";
const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
const collapsed = ref<boolean>(saved.collapsed ?? false);
watch(collapsed, () => localStorage.setItem(STORAGE_KEY, JSON.stringify({ collapsed: collapsed.value })));

// The preview frame plays the show's sound; this mutes it. The choice is kept
// for the frame to read, and carried to it by the `storage` event.
const muted = ref(readPreviewMuted());
watch(muted, writePreviewMuted);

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

// Opening a window hides the preview, so the show isn't heard twice.
const openWindow = () => {
  window.open("/view/program", "millionaire-program", "width=960,height=540");
  collapsed.value = true;
};
</script>

<template>
  <UCard :ui="{ header: 'px-3 py-2 sm:px-3', body: 'p-0 sm:p-0' }">
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold flex items-center gap-2">
          <UIcon name="i-lucide-clapperboard" class="size-5" /> {{ t("preview.title") }}
        </h2>
        <div class="flex items-center">
          <UButton
            :icon="muted ? 'i-lucide-volume-x' : 'i-lucide-volume-2'"
            size="xs"
            color="neutral"
            variant="ghost"
            :aria-label="muted ? t('preview.unmute') : t('preview.mute')"
            :aria-pressed="muted"
            @click="muted = !muted"
          />
          <UButton
            icon="i-lucide-external-link"
            size="xs"
            color="neutral"
            variant="ghost"
            :aria-label="t('preview.openWindow')"
            @click="openWindow"
          />
          <UButton
            :icon="collapsed ? 'i-lucide-chevron-down' : 'i-lucide-chevron-up'"
            size="xs"
            color="neutral"
            variant="ghost"
            :aria-label="collapsed ? t('preview.show') : t('preview.hide')"
            @click="collapsed = !collapsed"
          />
        </div>
      </div>
    </template>
    <div v-if="!collapsed" ref="frame" class="relative w-full overflow-hidden bg-black" style="aspect-ratio: 16 / 9">
      <iframe
        src="/view/program?preview"
        :title="t('preview.frameTitle')"
        class="absolute top-0 left-0 border-0 origin-top-left"
        :style="{ width: '1920px', height: '1080px', transform: `scale(${scale})` }"
      />
    </div>
  </UCard>
</template>
