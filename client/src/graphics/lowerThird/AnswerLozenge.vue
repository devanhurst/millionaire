<script setup lang="ts">
import { computed } from "vue";
import type { OptionLetter } from "@/types";
import Lozenge from "../lozenge/Lozenge.vue";
import { LOZENGE_FILLS } from "../lozenge/fills";

const props = defineProps<{
  letter: OptionLetter;
  answer: string;
  locked: boolean;
  correct: boolean;
  visible: boolean;
  dimmed?: boolean;
}>();

// A and C sit on the left, so their outlines light up towards the middle.
const glow = computed(() => (props.letter === "A" || props.letter === "C" ? "right" : "left"));
const fill = computed(() => {
  if (props.correct) return LOZENGE_FILLS.correct;
  if (props.locked) return LOZENGE_FILLS.final;
  return LOZENGE_FILLS.idle;
});

const textWeight = computed(() => {
  const length = props.answer.length;
  if (length >= 35) return "ultra-mega-condensed";
  if (length >= 25) return "ultra-condensed";
  if (length >= 15) return "condensed";
  return "";
});
</script>

<template>
  <Lozenge class="answer-lozenge" :class="{ locked, correct }" :fill="fill" :glow="glow">
    <div class="answer-content" :class="{ hidden: !visible && !dimmed, dimmed: !visible && dimmed }">
      <div class="answer-diamond">◆</div>
      <div class="answer-letter">{{ letter }}:</div>
      <div class="answer-text" :class="textWeight">{{ answer }}</div>
    </div>
  </Lozenge>
</template>

<style scoped>
.answer-lozenge {
  flex: 1;
  height: 100%;
}

.answer-content {
  position: absolute;
  inset: 0;
  opacity: 1;
}

.answer-content.hidden {
  opacity: 0;
}

.answer-content.dimmed {
  opacity: 0.3;
}

/* Placed from the lozenge's left point. */
.answer-diamond,
.answer-letter,
.answer-text {
  position: absolute;
  white-space: nowrap;
}

.answer-diamond {
  left: 20px;
  top: 20px;
  color: #f39b1c;
  transform: scale(1, 0.8);
  font-size: 36px;
}

.answer-letter {
  left: 50px;
  top: 28px;
  color: #f39b1c;
  font-size: 55px;
}

.answer-text {
  left: 100px;
  top: 24px;
  color: white;
  letter-spacing: -1px;
  font-size: 60px;
  transform: scale(0.9, 1);
  transform-origin: left;
}

.answer-text.condensed {
  transform: scale(0.8, 1);
}

.answer-text.ultra-condensed {
  transform: scale(0.6, 1);
}

.answer-text.ultra-mega-condensed {
  transform: scale(0.5, 1);
}

.locked .answer-diamond,
.locked .answer-letter,
.correct .answer-diamond,
.correct .answer-letter {
  color: white;
}

.locked .answer-text,
.correct .answer-text {
  color: black;
}
</style>
