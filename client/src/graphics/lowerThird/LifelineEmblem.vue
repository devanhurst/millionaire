<script setup lang="ts">
import { useId } from "vue";
import type { Lifeline } from "@/types";

// A lifeline's oval, drawn rather than taken from the money tree's images, as
// those are too small for the size the lifelines lozenge shows them at. A used
// one is crossed out, as on the tree.
defineProps<{ lifeline: Lifeline; used: boolean }>();

const clipId = `emblem-${useId()}`;
</script>

<template>
  <svg class="emblem" viewBox="0 0 134 84" aria-hidden="true">
    <defs>
      <clipPath :id="clipId"><ellipse cx="67" cy="42" rx="61" ry="36" /></clipPath>
    </defs>
    <ellipse cx="67" cy="42" rx="63" ry="38" fill="black" stroke="#3f7fb8" stroke-width="7" />
    <ellipse cx="67" cy="42" rx="63" ry="38" fill="none" stroke="#a5d4f2" stroke-width="3" />

    <text
      v-if="lifeline === 'fifty-fifty'"
      x="67"
      y="55.5"
      text-anchor="middle"
      textLength="98"
      font-family="Arial, Helvetica, sans-serif"
      font-weight="bold"
      font-size="39"
      fill="white"
    >50:50</text>

    <g v-else-if="lifeline === 'phone-a-friend'" stroke-linejoin="round">
      <polyline
        points="10,31 17,29 18,36 25,35 26,42 32,41 33,48 39,47 41,54 46,54 47,62 53,62"
        fill="none"
        stroke="white"
        stroke-width="2.5"
      />
      <path
        d="M86 5 L101 10 Q104 12 103 18 L101 28 L75 76 Q71 81 65 80 L52 70 Q50 67 53 64 L60 56 Q62 54 65 55 L71 57 L85 30 L79 23 Q77 21 78 18 L82 7 Q83 4 86 5 Z"
        fill="white"
      />
      <g fill="black">
        <path d="M86.5 7.5 L96 10.5 Q98.5 11.5 98 14 L95 25 Q94 28 91.5 26.5 L82 21 Q80 20 80.5 18 L84 9 Q85 7 86.5 7.5 Z" />
        <path d="M87.5 30.5 L92.5 31.5 L77 60.5 L73 58 Z" />
        <path d="M64 57.5 L71 61 Q73 62 72 64 L66.5 75 Q65 77.5 63 76 L54.5 69 Q53 67.5 54.5 65.5 L61 58 Q62.5 56.5 64 57.5 Z" />
      </g>
    </g>

    <g v-else :clip-path="`url(#${clipId})`" fill="black" stroke="white" stroke-width="3" stroke-linejoin="round">
      <g v-for="side in [1, -1]" :key="side" :transform="side === 1 ? undefined : 'translate(134 0) scale(-1 1)'">
        <path d="M46 61 H13 L14.5 39 L28 31 H40 L54 39 V61" />
        <circle cx="34" cy="22" r="9.5" />
      </g>
      <path d="M45 66 L49 41 L61 35 H73 L85 41 L89 66 Z" />
      <circle cx="67" cy="26" r="9.5" />
    </g>

    <g v-if="used" stroke-linecap="butt">
      <path d="M20 14 L114 70 M114 14 L20 70" stroke="#231f20" stroke-width="15" />
      <path d="M21 14.6 L113 69.4 M113 14.6 L21 69.4" stroke="#ef3e23" stroke-width="13" />
    </g>
  </svg>
</template>

<style scoped>
.emblem {
  display: block;
  overflow: visible;
}
</style>
