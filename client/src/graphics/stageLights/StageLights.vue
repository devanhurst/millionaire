<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { state } from "@/state/store";
import { createStageLights, type StageLights, type StageLightsInput } from "./scene";

// A WebGL layer of spotlights, haze and bloom, behind the DOM graphics, after
// the show's lights-down shot. It only ever draws light, and doesn't touch the
// graphics: all text stays in the DOM above it. Add `?webgl=off` to a view's
// URL to leave it out, e.g. on a machine without a GPU.
const canvas = ref<HTMLCanvasElement | null>(null);
let lights: StageLights | null = null;
let unmounted = false;

// Read every frame by the scene, so the game never has to push into it. The
// lights going down (with the final five questions' own effect), or coming
// back up on the reveal, and the ring on the host are all it follows.
const read = (): StageLightsInput => ({
  lights: state.presentation.lights,
  instant: state.presentation.lightsInstant,
  host: state.presentation.askingHost,
});

onMounted(async () => {
  if (new URLSearchParams(location.search).get("webgl") === "off") return;
  try {
    const created = await createStageLights(canvas.value!, read);
    if (unmounted) created.dispose();
    else lights = created;
  } catch (error) {
    // No WebGL: the show goes on with the DOM lights alone.
    console.warn("Stage lights unavailable:", error);
  }
});
onBeforeUnmount(() => {
  unmounted = true;
  lights?.dispose();
});
</script>

<template>
  <canvas ref="canvas" class="stage-lights" width="1920" height="1080" aria-hidden="true"></canvas>
</template>

<style scoped>
.stage-lights {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  visibility: hidden;
}
</style>
