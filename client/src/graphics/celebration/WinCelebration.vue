<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { state, writerNow } from "@/state/store";
import { createCelebration, type Celebration } from "./scene";

// The million-dollar win, drawn in three.js behind the DOM graphics: a flash,
// god-rays, searchlights, fireworks, gold dust and confetti. It is mounted for
// as long as the win is on (see the lights layer), and counts from the moment
// the win started, so every view agrees. Add `?webgl=off` to leave it out.
const canvas = ref<HTMLCanvasElement | null>(null);
let celebration: Celebration | null = null;
let unmounted = false;

onMounted(async () => {
  if (new URLSearchParams(location.search).get("webgl") === "off") return;
  try {
    const created = await createCelebration(canvas.value!, () => {
      const startedAt = state.presentation.confettiStartedAt;
      return startedAt === null ? -1 : (writerNow() - startedAt) / 1000;
    });
    if (unmounted) created.dispose();
    else celebration = created;
  } catch (error) {
    console.warn("Win celebration unavailable:", error);
  }
});
onBeforeUnmount(() => {
  unmounted = true;
  celebration?.dispose();
});
</script>

<template>
  <canvas
    ref="canvas"
    class="celebration"
    width="1920"
    height="1080"
    aria-hidden="true"
  ></canvas>
</template>

<style scoped>
.celebration {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  visibility: hidden;
}
</style>
