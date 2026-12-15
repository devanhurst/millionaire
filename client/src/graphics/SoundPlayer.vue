<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { onGameEvent, state } from "@/state/store";
import { cuesToWarm } from "@/lib/warmCues";
import { createSoundPlayer } from "@/lib/soundPlayer";
import { isObs } from "@/lib/viewBackground";
import { usePreviewMuted } from "@/lib/previewMute";

const blocked = ref(false);
// Ask for a click up front, instead of waiting for a sound to be blocked, so
// the first cue of the show isn't lost. A page that has already had a click
// (like the soundboard toggle) doesn't need asking. Nor does an OBS browser
// source: nobody can click it, and OBS lets pages play sound without a click.
// If a sound is ever blocked anyway, the prompt still appears. A muted
// preview never asks.
const unlocked = ref(isObs() || (navigator.userActivation?.hasBeenActive ?? false));
// The control page's preview plays the show too, and its mute button silences
// it. Anywhere else the sound is never muted.
const previewMuted = usePreviewMuted();
const muted = useRoute().query.preview !== undefined ? previewMuted : ref(false);
const player = createSoundPlayer((isBlocked) => (blocked.value = isBlocked), muted);

// Keep the next question's sounds warm as the game moves on.
const stopWarming = watch(() => cuesToWarm(state).join("|"), () => player.prepare(cuesToWarm(state)), {
  immediate: true,
});

const stopListening = onGameEvent((event) => {
  if (event.type === "sfx") player.handle(event);
});

function enable() {
  unlocked.value = true;
  player.unblock();
}

onUnmounted(() => {
  stopListening();
  stopWarming();
  player.dispose();
});
</script>

<template>
  <Teleport to="body">
    <div v-if="!muted && (!unlocked || blocked)" class="prompt" @click="enable">
      <button type="button" class="play">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z" fill="currentColor" /></svg>
        {{ $t("graphics.enableAudio") }}
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.prompt {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #000;
  cursor: pointer;
}
.play {
  display: flex;
  align-items: center;
  gap: 2vmin;
  padding: 3vmin 6vmin;
  font-size: 5vmin;
  font-weight: 700;
  color: #000;
  background: #fff;
  border: none;
  border-radius: 9999px;
  cursor: pointer;
}
.play:hover {
  background: rgba(255, 255, 255, 0.85);
}
.play svg {
  width: 6vmin;
  height: 6vmin;
}
</style>
