<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { setVolume, sfx } from "@/state/actions";
import SoundPlayer from "@/graphics/SoundPlayer.vue";
import { volume } from "@/lib/volume";

const { t } = useI18n();
const SOUNDS = computed(() => [
  { cue: "soundboard:last-night", label: t("soundboard.lastNight"), icon: "i-lucide-history" },
  { cue: "soundboard:intro", label: t("soundboard.intro"), icon: "i-lucide-music" },
  { cue: "soundboard:ambience", label: t("soundboard.ambience"), icon: "i-lucide-waves" },
  { cue: "soundboard:explain-the-rules", label: t("soundboard.rules"), icon: "i-lucide-book-open" },
  { cue: "soundboard:total-prize-money", label: t("soundboard.totalPrize"), icon: "i-lucide-hand-coins" },
  { cue: "soundboard:times-up", label: t("soundboard.timesUp"), icon: "i-lucide-alarm-clock-off" },
]);

const PLAY_HERE_KEY = "millionaire:playHere";
const playHere = ref(localStorage.getItem(PLAY_HERE_KEY) === "true");
watch(playHere, (value) => localStorage.setItem(PLAY_HERE_KEY, String(value)));
</script>

<template>
  <UCard :ui="{ body: 'p-3 sm:p-3' }">
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold flex items-center gap-2">
          <UIcon name="i-lucide-audio-lines" class="size-5" /> {{ t("soundboard.title") }}
        </h2>
        <USwitch v-model="playHere" :label="t('soundboard.playHere')" size="sm" />
      </div>
    </template>
    <div class="grid grid-cols-2 gap-2">
      <UButton
        v-for="sound in SOUNDS"
        :key="sound.cue"
        color="neutral"
        variant="outline"
        :icon="sound.icon"
        :label="sound.label"
        class="justify-start"
        @click="sfx({ action: 'play', cue: sound.cue })"
      />
    </div>
    <div class="flex items-center gap-2 mt-3">
      <UIcon name="i-lucide-volume-2" class="size-5 shrink-0" />
      <USlider :model-value="volume" :min="0" :max="1" :step="0.01" :aria-label="t('soundboard.volume')" @update:model-value="setVolume(Number($event))" />
      <span class="text-xs tabular-nums w-9 text-right">{{ Math.round(volume * 100) }}%</span>
    </div>
    <SoundPlayer v-if="playHere" />
  </UCard>
</template>
