<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { onGameEvent } from "@/state/store";
import { createSoundPlayer } from "@/lib/soundPlayer";

const blocked = ref(false);
const player = createSoundPlayer((isBlocked) => (blocked.value = isBlocked));

const stopListening = onGameEvent((event) => {
  if (event.type === "sfx") player.handle(event);
});

onUnmounted(() => {
  stopListening();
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
