<script setup lang="ts">
import { ref, watch } from "vue";
import { setVolume, sfx } from "@/state/actions";
import SoundPlayer from "@/graphics/SoundPlayer.vue";
import { volume } from "@/lib/volume";

const SOUNDS = [
  { cue: "soundboard:last-night", label: "Last night on…", icon: "i-lucide-history" },
  { cue: "soundboard:intro", label: "Intro", icon: "i-lucide-music" },
  { cue: "soundboard:ambience", label: "Ambience", icon: "i-lucide-waves" },
  { cue: "soundboard:explain-the-rules", label: "Explain the rules", icon: "i-lucide-book-open" },
  { cue: "soundboard:total-prize-money", label: "Total prize money", icon: "i-lucide-hand-coins" },
  { cue: "soundboard:times-up", label: "Time's up", icon: "i-lucide-alarm-clock-off" },
];

const PLAY_HERE_KEY = "millionaire:playHere";
const playHere = ref(localStorage.getItem(PLAY_HERE_KEY) === "true");
watch(playHere, (value) => localStorage.setItem(PLAY_HERE_KEY, String(value)));
</script>

<template>
  <UCard :ui="{ body: 'p-3 sm:p-3' }">
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold flex items-center gap-2">
          <UIcon name="i-lucide-audio-lines" class="size-5" /> Soundboard
        </h2>
        <USwitch v-model="playHere" label="Play in this tab" size="sm" />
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
      <USlider :model-value="volume" :min="0" :max="1" :step="0.01" aria-label="Master volume" @update:model-value="setVolume(Number($event))" />
      <span class="text-xs tabular-nums w-9 text-right">{{ Math.round(volume * 100) }}%</span>
    </div>
    <SoundPlayer v-if="playHere" />
  </UCard>
</template>
