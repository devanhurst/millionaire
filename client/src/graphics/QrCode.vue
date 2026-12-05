<script setup lang="ts">
import { computed } from "vue";
import { renderSVG } from "uqr";

const props = defineProps<{ value: string }>();

// Our own generated markup, never user input, so v-html is safe here.
const svg = computed(() => renderSVG(props.value, { ecc: "M", border: 0 }));
</script>

<template>
  <div class="qr" v-html="svg"></div>
</template>

<style scoped>
.qr :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
