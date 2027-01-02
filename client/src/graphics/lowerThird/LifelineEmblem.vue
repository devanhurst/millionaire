<script setup lang="ts">
import { useId } from "vue";
import type { Lifeline } from "@/types";
import { DOUBLE_DIP } from "./emblemPaths";

// A lifeline's oval: the money tree's art as vectors, since those images are
// too small to stay sharp at the size the lifelines lozenge shows them. The
// shapes were fitted to the images' pixels, so change them only to match.
defineProps<{ lifeline: Lifeline; used: boolean }>();

const clipId = `emblem-${useId()}`;

const FIFTY_FIFTY =
  "M39 45.6Q39 49.6 36.4 52Q33.9 54.4 29.5 54.4Q25.6 54.4 23.3 52.7Q20.9 51 20.4 47.7L25.5 47.3Q25.9 48.9 26.9 49.7Q28 50.4 29.5 50.4Q31.4 50.4 32.6 49.2Q33.7 48 33.7 45.7Q33.7 43.7 32.6 42.5Q31.5 41.3 29.6 41.3Q27.5 41.3 26.1 43H21.1L22 28.7H37.5V32.5H26.7L26.3 38.9Q28.1 37.2 30.9 37.2Q34.6 37.2 36.8 39.5Q39 41.7 39 45.6ZM59.7 41.4Q59.7 47.8 57.5 51.1Q55.3 54.4 50.8 54.4Q42 54.4 42 41.4Q42 36.8 43 33.9Q43.9 31.1 45.9 29.7Q47.8 28.3 51 28.3Q55.5 28.3 57.6 31.6Q59.7 34.8 59.7 41.4ZM54.6 41.4Q54.6 37.9 54.3 35.9Q53.9 34 53.1 33.1Q52.4 32.3 50.9 32.3Q49.4 32.3 48.6 33.1Q47.8 34 47.5 35.9Q47.1 37.9 47.1 41.4Q47.1 44.8 47.5 46.8Q47.8 48.7 48.6 49.6Q49.4 50.4 50.8 50.4Q52.3 50.4 53.1 49.5Q53.9 48.6 54.2 46.7Q54.6 44.7 54.6 41.4ZM65.8 40.5V35.4H71.1V40.5ZM65.8 54V49H71.1V54ZM95.7 45.6Q95.7 49.6 93.2 52Q90.6 54.4 86.2 54.4Q82.3 54.4 80 52.7Q77.7 51 77.2 47.7L82.3 47.3Q82.7 48.9 83.7 49.7Q84.7 50.4 86.3 50.4Q88.2 50.4 89.3 49.2Q90.5 48 90.5 45.7Q90.5 43.7 89.4 42.5Q88.3 41.3 86.4 41.3Q84.2 41.3 82.9 43H77.9L78.8 28.7H94.2V32.5H83.4L83 38.9Q84.9 37.2 87.7 37.2Q91.3 37.2 93.5 39.5Q95.7 41.7 95.7 45.6ZM116.5 41.4Q116.5 47.8 114.3 51.1Q112 54.4 107.6 54.4Q98.7 54.4 98.7 41.4Q98.7 36.8 99.7 33.9Q100.7 31.1 102.6 29.7Q104.5 28.3 107.7 28.3Q112.3 28.3 114.4 31.6Q116.5 34.8 116.5 41.4ZM111.4 41.4Q111.4 37.9 111 35.9Q110.7 34 109.9 33.1Q109.1 32.3 107.7 32.3Q106.1 32.3 105.3 33.1Q104.5 34 104.2 35.9Q103.9 37.9 103.9 41.4Q103.9 44.8 104.2 46.8Q104.6 48.7 105.3 49.6Q106.1 50.4 107.6 50.4Q109.1 50.4 109.8 49.5Q110.6 48.6 111 46.7Q111.4 44.7 111.4 41.4Z";
const HANDSET =
  "M81.8 8.4Q84.0 2.9 89.6 5.0L95.7 7.3Q103.9 10.4 103.4 15.5L103.4 16.4Q103.0 20.5 101.4 24.4L97.5 34.1Q95.2 39.8 92.2 45.3L78.9 69.4Q75.6 75.5 70.6 79.5L70.6 79.5Q65.5 83.5 58.6 78.2L58.6 78.2Q51.6 72.8 51.3 69.2L51.1 66.6Q51.0 65.5 51.7 64.6L59.2 56.0Q61.5 53.4 64.6 54.7L66.3 55.4Q69.4 56.7 71.0 53.6L80.5 35.8Q83.5 30.1 83.3 28.9L83.3 28.9Q83.1 27.7 79.8 24.6L79.8 24.6Q76.5 21.4 78.2 17.2Z";
// The earpiece, the grip and the mouthpiece.
const HANDSET_INSIDES = [
  "M83.8 9.4Q85.1 5.8 88.7 7.2L95.2 9.8Q97.8 10.9 96.9 13.5L92.7 25.0Q91.6 27.9 88.8 26.9L84.5 25.5Q83.1 25.0 82.1 23.9L80.8 22.5Q79.4 21.0 80.1 19.2Z",
  "M85.8 28.1Q85.7 27.8 86.0 28.0L87.7 28.9Q89.2 29.8 91.0 29.8L93.1 29.8Q93.3 29.8 93.3 30.0L93.4 31.8Q93.5 33.7 91.8 36.8L80.5 57.2Q78.1 61.5 76.5 62.1L76.5 62.1Q74.8 62.8 73.4 61.4L71.1 59.2Q70.7 58.9 71.0 58.4L85.1 33.0Q85.9 31.6 85.8 29.9Z",
  "M61.3 58.1Q62.5 56.8 64.1 56.8L65.3 56.9Q65.7 56.9 66.1 57.2L71.1 61.2Q73.4 63.1 71.6 65.4L65.3 73.5Q63.8 75.6 61.5 75.4L61.5 75.4Q59.3 75.2 57.2 73.0L54.7 70.5Q52.4 68.2 54.5 65.7Z",
];
const CORD =
  "15.0,23.7 11.4,33.8 20.9,32.5 19.4,40.0 28.2,38.7 26.5,46.3 35.4,44.8 33.9,52.5 42.5,51.2 40.9,58.8 49.9,57.6 48.1,65.1 55.6,64.7";
// Drawn upright, then tilted like the handset.
const MICROPHONE =
  "M-13.5 -25A13.5 13.5 0 0 1 13.5 -25V-19Q13.5 -11.5 9.6 -8.5L6.8 32Q6.5 37 0 37T-6.8 32L-9.6 -8.5Q-13.5 -11.5 -13.5 -19Z";
// The head, the collar and the body.
const MICROPHONE_INSIDES = [
  "M-10 -24.5A10 10 0 0 1 10 -24.5V-19.5H-10Z",
  "M-9.9 -16H9.9Q9.4 -12.8 7.2 -11.5H-7.2Q-9.4 -12.8 -9.9 -16Z",
  "M-6.1 -7.5H6.1L3.6 31.3Q3.4 33.6 0 33.6T-3.6 31.3Z",
];
const MICROPHONE_GRILLE = "M-3.4 -34V-19.5M3.4 -34V-19.5M-10.5 -28.6H10.5M-10.5 -23.9H10.5";
</script>

<template>
  <svg class="emblem" viewBox="0 0 135 84" aria-hidden="true">
    <defs>
      <clipPath :id="clipId"><ellipse cx="67.5" cy="42.1" rx="59.4" ry="34.4" /></clipPath>
    </defs>
    <ellipse cx="67.5" cy="42.1" rx="63" ry="38" fill="black" stroke="#00a8e7" stroke-width="7.2" />

    <path v-if="lifeline === 'fifty-fifty'" :d="FIFTY_FIFTY" fill="white" />

    <template v-else-if="lifeline === 'phone-a-friend'">
      <polyline
        :points="CORD"
        :clip-path="`url(#${clipId})`"
        fill="none"
        stroke="white"
        stroke-width="3.26"
      />
      <path :d="HANDSET" fill="white" />
      <path v-for="inside in HANDSET_INSIDES" :key="inside" :d="inside" fill="black" />
    </template>

    <!-- The same Q as the money tree's switch-the-question.svg. -->
    <g v-else-if="lifeline === 'switch-the-question'" fill="none" stroke="white" stroke-width="9.5">
      <circle cx="67.5" cy="40.5" r="18.5" />
      <path d="M68.5 44.5 L86.5 63" />
    </g>

    <path v-else-if="lifeline === 'double-dip'" :d="DOUBLE_DIP" fill="white" />

    <!-- The same microphone as the money tree's ask-the-host.svg. -->
    <g v-else-if="lifeline === 'ask-the-host'" transform="translate(67.5 41.5) rotate(27)">
      <path :d="MICROPHONE" fill="white" />
      <path v-for="inside in MICROPHONE_INSIDES" :key="inside" :d="inside" fill="black" />
      <path :d="MICROPHONE_GRILLE" fill="none" stroke="white" stroke-width="1.7" />
      <path d="M0 0.5V8.5" stroke="white" stroke-width="4" stroke-linecap="round" />
    </g>

    <g v-else :clip-path="`url(#${clipId})`" fill="black" stroke="white" stroke-width="4">
      <g v-for="side in [1, -1]" :key="side" :transform="side === 1 ? undefined : 'translate(134.6 0) scale(-1 1)'">
        <path d="M12.7 61.6 L15.2 37.9 L29.4 30.8 H37.9 L54.2 38.9 V61.6 Z" />
        <circle cx="33.7" cy="22.2" r="8.4" />
      </g>
      <path d="M46.1 65.7 L48.7 41.9 L63.2 34.3 H71.4 L85.9 41.9 L88.5 65.7 Z" />
      <circle cx="67.3" cy="26.2" r="8.4" />
    </g>

    <g v-if="used">
      <path d="M20.5 14.5 L114.5 69.5 M114.5 14.5 L20.5 69.5" stroke="#231f20" stroke-width="15" />
      <path d="M21.2 15 L113.8 69 M113.8 15 L21.2 69" stroke="#ef4023" stroke-width="14" />
    </g>
  </svg>
</template>

<style scoped>
.emblem {
  display: block;
  overflow: visible;
}
</style>
