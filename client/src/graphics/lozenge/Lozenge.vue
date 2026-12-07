<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from "vue";
import { lozengePath } from "./lozengePath";

// The show's lozenge: a bar with pointed ends, drawn at whatever size its box
// is given. The outline is SVG; the fill is any CSS background, clipped to the
// shape, so it can be a colour, a gradient or an image; layers that a single
// background can't make go in the fill slot, clipped the same way. Content
// goes on top.
const props = withDefaults(
  defineProps<{
    // Any CSS background.
    fill?: string;
    // Where the outline is lightest: towards the middle of the frame.
    glow?: "center" | "left" | "right";
    // The outline's width, in pixels.
    border?: number;
    // How far each point reaches, as a fraction of the height.
    depth?: number;
  }>(),
  { fill: "black", glow: "center", border: 4.5, depth: 0.45 },
);

const root = ref<HTMLElement | null>(null);
const size = ref({ width: 0, height: 0 });
let observer: ResizeObserver | null = null;

onMounted(() => {
  const element = root.value!;
  size.value = { width: element.offsetWidth, height: element.offsetHeight };
  observer = new ResizeObserver(() => {
    size.value = { width: element.offsetWidth, height: element.offsetHeight };
  });
  observer.observe(element);
});
onBeforeUnmount(() => observer?.disconnect());

const path = computed(() =>
  size.value.width && size.value.height
    ? lozengePath(size.value.width, size.value.height, { inset: props.border / 2, depth: props.depth })
    : "",
);

const gradientId = `lozenge-${useId()}`;
const LIGHT = "#ade1f6";
const DARK = "#4a9bd9";
const stops = computed(() => {
  switch (props.glow) {
    case "left":
      return [LIGHT, DARK];
    case "right":
      return [DARK, LIGHT];
    default:
      return [DARK, LIGHT, DARK];
  }
});
</script>

<template>
  <div ref="root" class="lozenge">
    <div class="fill" :style="{ background: fill, clipPath: path ? `path('${path}')` : 'none' }">
      <slot name="fill" />
    </div>
    <svg class="outline" :width="size.width" :height="size.height" aria-hidden="true">
      <defs>
        <linearGradient :id="gradientId" gradientUnits="userSpaceOnUse" x1="0" y1="0" :x2="size.width" y2="0">
          <stop
            v-for="(colour, index) in stops"
            :key="index"
            :offset="index / (stops.length - 1)"
            :stop-color="colour"
          />
        </linearGradient>
      </defs>
      <path v-if="path" :d="path" fill="none" :stroke="`url(#${gradientId})`" :stroke-width="border" />
    </svg>
    <div class="content"><slot /></div>
  </div>
</template>

<style scoped>
.lozenge {
  position: relative;
}

.fill,
.outline,
.content {
  position: absolute;
  inset: 0;
}

.outline {
  overflow: visible;
}
</style>
