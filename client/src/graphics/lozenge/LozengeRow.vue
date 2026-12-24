<script setup lang="ts">
// A row of lozenges on the line that runs through them to the frame's edges.
withDefaults(defineProps<{ line?: number }>(), { line: 5 });
</script>

<template>
  <div class="lozenge-row">
    <div class="line" :style="{ height: `${line}px` }" />
    <slot />
  </div>
</template>

<style scoped>
.lozenge-row {
  position: relative;
  display: flex;
}

.line {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  background: #4a9bd9;
}
</style>
