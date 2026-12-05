<script setup lang="ts">
import { computed } from "vue";
import type { OptionLetter } from "@/types";

const props = defineProps<{
  letter: OptionLetter;
  answer: string;
  locked: boolean;
  correct: boolean;
  visible: boolean;
  dimmed?: boolean;
}>();

const side = computed(() =>
  props.letter === "A" || props.letter === "C" ? "answer--lozenge__left" : "answer--lozenge__right",
);

const textWeight = computed(() => {
  const length = props.answer.length;
  if (length >= 35) return "ultra-mega-condensed";
  if (length >= 25) return "ultra-condensed";
  if (length >= 15) return "condensed";
  return "";
});
</script>

<template>
  <div :class="[side, { locked, correct }]">
    <div class="answer-content" :class="{ hidden: !visible && !dimmed, dimmed: !visible && dimmed }">
      <div class="answer-diamond">◆</div>
      <div class="answer-letter">{{ letter }}:</div>
      <div class="answer-text" :class="textWeight">{{ answer }}</div>
    </div>
  </div>
</template>

<style scoped>
.answer-content {
  opacity: 1;
}

.answer-content.hidden {
  opacity: 0;
}

.answer-content.dimmed {
  opacity: 0.3;
}

.answer--lozenge__left {
  width: 50%;
  height: 100%;
  background-image: url("../../assets/images/lozenges/answer-left.png");
  background-repeat: no-repeat;
}

.answer--lozenge__right {
  width: 50%;
  height: 100%;
  background-image: url("../../assets/images/lozenges/answer-right.png");
  background-repeat: no-repeat;
}

.answer-diamond {
  color: #f39b1c;
  transform: scale(1, 0.8);
  margin-top: 20px;
  font-size: 36px;
}

.answer-letter {
  color: #f39b1c;
  font-size: 55px;
  margin-top: 28px;
}

.answer-text {
  color: white;
  letter-spacing: -1px;
  margin-top: 24px;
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

.answer--lozenge__left .answer-diamond {
  position: absolute;
  margin-left: 360px;
}

.answer--lozenge__left .answer-letter {
  position: absolute;
  margin-left: 390px;
}

.answer--lozenge__left .answer-text {
  position: absolute;
  margin-left: 440px;
}

.answer--lozenge__right .answer-diamond {
  position: absolute;
  margin-left: 35px;
}

.answer--lozenge__right .answer-letter {
  position: absolute;
  margin-left: 65px;
}

.answer--lozenge__right .answer-text {
  position: absolute;
  margin-left: 115px;
}

.answer--lozenge__left.locked {
  background-image: url("../../assets/images/lozenges/answer-left-final.png");
}

.answer--lozenge__right.locked {
  background-image: url("../../assets/images/lozenges/answer-right-final.png");
}

.answer--lozenge__left.correct {
  background-image: url("../../assets/images/lozenges/answer-left-correct.png");
}

.answer--lozenge__right.correct {
  background-image: url("../../assets/images/lozenges/answer-right-correct.png");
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
