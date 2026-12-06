<script setup lang="ts">
// The glowing gold gem either side of an amount on the money straps: a
// diamond, wider than it is tall.
withDefaults(defineProps<{ width?: number }>(), { width: 46 });
</script>

<template>
  <div class="gem" :style="{ width: `${width}px`, height: `${width * 0.66}px` }">
    <div class="stone" />
  </div>
</template>

<style scoped>
/* The glow goes on the wrapper, as the clip would cut off a shadow on the stone. */
.gem {
  flex-shrink: 0;
  filter: drop-shadow(0 0 6px #f4c584) drop-shadow(0 0 14px #f4c584) drop-shadow(0 0 24px rgb(244 197 132 / 70%));
}

.stone {
  width: 100%;
  height: 100%;
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
  background: radial-gradient(ellipse at 50% 42%, #fff6d8, #f6cf8e 35%, #d99a3e 70%, #a8701f);
}
</style>
