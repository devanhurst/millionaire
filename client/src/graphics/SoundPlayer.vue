<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import { onGameEvent, state } from "@/state/store";
import { cuesToWarm } from "@/lib/warmCues";
import { createSoundPlayer } from "@/lib/soundPlayer";

const blocked = ref(false);
const player = createSoundPlayer((isBlocked) => (blocked.value = isBlocked));

// Keep the next question's sounds warm as the game moves on.
const stopWarming = watch(() => cuesToWarm(state).join("|"), () => player.prepare(cuesToWarm(state)), {
  immediate: true,
});

const stopListening = onGameEvent((event) => {
  if (event.type === "sfx") player.handle(event);
});

onUnmounted(() => {
  stopListening();
  stopWarming();
  player.dispose();
});
</script>

<template>
  <button v-if="blocked" class="unblock" @click="player.unblock()">
    The browser blocked a sound. Click to enable audio.
  </button>
</template>

<style scoped>
.unblock {
  position: fixed;
  top: 10px;
  left: 10px;
  z-index: 10;
  padding: 12px 18px;
  font-size: 16px;
  background: #f39b1c;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
</style>
