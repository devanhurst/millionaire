<script lang="ts">
import { tsParticles, type Container, type ISourceOptions } from "tsparticles-engine";
import { loadFull } from "tsparticles";

let engineReady: Promise<void> | null = null;
</script>

<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";

const options: ISourceOptions = {
  autoPlay: true,
  // Drawn in the lights layer, under the other graphics, not over the window.
  fullScreen: { enable: false },
  emitters: [0, 25, 50, 75, 100].map((x) => ({
    position: { x, y: -10 },
    rate: { quantity: 5, delay: 0.5 },
    life: { count: 1, duration: 30, delay: 0 },
  })),
  particles: {
    color: { value: ["#0c9696", "#3eb25f", "#8c3c8c", "#9b9999"] },
    move: {
      direction: "bottom",
      enable: true,
      outModes: { top: "none", default: "destroy" },
      size: true,
      speed: { min: 5, max: 10 },
    },
    opacity: {
      value: 1,
      animation: {
        enable: false,
        startValue: "max",
        destroy: "min",
        speed: 0.3,
        sync: true,
      },
    },
    rotate: {
      value: { min: 0, max: 360 },
      direction: "random",
      move: true,
      animation: { enable: true, speed: 60 },
    },
    tilt: {
      direction: "random",
      enable: true,
      move: true,
      value: { min: 0, max: 360 },
      animation: { enable: true, speed: 60 },
    },
    shape: { type: "square", options: {} },
    size: { value: { min: 15, max: 15 } },
    roll: {
      darken: { enable: true, value: 30 },
      enlighten: { enable: true, value: 30 },
      enable: false,
      speed: { min: 15, max: 25 },
    },
    wobble: {
      distance: 30,
      enable: true,
      move: true,
      speed: { min: -15, max: 15 },
    },
  },
};

let container: Container | undefined;
let unmounted = false;

onMounted(async () => {
  engineReady ??= loadFull(tsParticles);
  await engineReady;
  if (unmounted) return;
  container = await tsParticles.load({ id: "confetti", options });
});

onUnmounted(() => {
  unmounted = true;
  container?.destroy();
});
</script>

<template>
  <div id="confetti"></div>
</template>

<style scoped>
#confetti {
  position: absolute;
  inset: 0;
}

#confetti :deep(canvas) {
  width: 100% !important;
  height: 100% !important;
}
</style>
