<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { state, writerNow } from "@/state/store";
import WinCelebration from "../celebration/WinCelebration.vue";

// The celebration runs for 36s; a view that loads later shouldn't start a burst.
const CONFETTI_MS = 40_000;

const now = ref(writerNow());
const ticker = setInterval(() => (now.value = writerNow()), 1000);
onUnmounted(() => clearInterval(ticker));

const confetti = computed(() => {
  const startedAt = state.presentation.confettiStartedAt;
  return startedAt !== null && now.value - startedAt < CONFETTI_MS;
});
</script>

<template>
  <div class="lights" :class="state.presentation.lights">
    <div class="border"></div>
    <div class="brightness"></div>
    <WinCelebration
      v-if="confetti"
      :key="state.presentation.confettiStartedAt ?? 0"
    />
  </div>
</template>

<style scoped>
.lights {
  position: absolute;
  inset: 0;
}

.brightness {
  position: absolute;
  height: 100%;
  width: 100%;
  background-color: black;
  box-shadow: none;
  opacity: 0;
  transition: opacity 2s;
}

.border {
  position: absolute;
  height: 100%;
  width: 100%;
  background-color: transparent;
  box-shadow: none;
  transition: box-shadow 2s;
}

.lights.fastest-finger .brightness {
  opacity: 0.12;
}

.lights.round-2 .brightness {
  opacity: 0.2;
}

.lights.round-3 .brightness {
  opacity: 0.5;
}

.lights.fastest-finger .border,
.lights.round-2 .border {
  box-shadow:
    inset 0 0 50px black,
    inset 0 0 100px black,
    inset 0 0 150px black,
    inset 0 0 200px black,
    inset 0 0 250px black,
    inset 0 0 300px black,
    inset 0 0 350px black;
}

.lights.round-3 .border {
  box-shadow:
    inset 0 0 50px black,
    inset 0 0 100px black,
    inset 0 0 150px black,
    inset 0 0 200px black,
    inset 0 0 250px black,
    inset 0 0 300px black,
    inset 0 0 350px black,
    inset 0 0 400px black,
    inset 0 0 450px black,
    inset 0 0 500px black;
}
</style>
