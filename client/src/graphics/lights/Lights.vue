<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { onGameEvent, state, writerNow } from "@/state/store";
import WinCelebration from "../celebration/WinCelebration.vue";

// The celebration runs for 36s; a view that loads later shouldn't start a burst.
const CONFETTI_MS = 40_000;

const now = ref(writerNow());
const ticker = setInterval(() => (now.value = writerNow()), 1000);
onUnmounted(() => clearInterval(ticker));

// A pulse of the lights: a quick flash that fades. Each one restarts it.
const pulse = ref(0);
const stopPulses = onGameEvent((event) => {
  if (event.type === "lights-pulse") pulse.value += 1;
});
onUnmounted(stopPulses);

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
    <div v-if="pulse" :key="pulse" class="pulse"></div>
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

.pulse {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    ellipse at 50% 40%,
    #e8f4ff 0%,
    #8fc3ff 45%,
    #3b8ad8 100%
  );
  mix-blend-mode: screen;
  opacity: 0;
  animation: pulse 0.45s ease-out;
}

@keyframes pulse {
  0% {
    opacity: 0;
  }
  20% {
    opacity: 0.45;
  }
  100% {
    opacity: 0;
  }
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
