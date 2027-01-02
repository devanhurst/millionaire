<script setup lang="ts">
// The x2 of Double Dip's emblem, in its 135 × 84 box. The same as the money
// tree's double-dip.svg. The x goes on top of the 2, outlined in black so that
// it stands apart where they overlap.
const TWO =
  "M52 64C53.2 58 56.5 54 63 49.2L75.5 40.3C81 36.5 83.4 34 83.4 30.6C83.4 26.6 80.5 24.3 75 24.3C69.8 24.3 66.4 27 65.9 31.6L53.7 30.4C54.2 21.5 62.5 17 76.2 17C88.5 17 96 21.5 96 30C96 36.5 91.5 41 82.6 47C79.5 49 74 52.7 71.5 55.7H96.1V64Z";
const X = "M37 36H45.3L49.5 40.4L54.8 36H62.8L53.6 44.8L62.5 54H55.5L49.4 48L44.5 54H36.4L45.5 44.8Z";
</script>

<template>
  <g fill="white">
    <path :d="TWO" />
    <path :d="X" stroke="black" stroke-width="3" stroke-linejoin="round" paint-order="stroke" />
  </g>
</template>
