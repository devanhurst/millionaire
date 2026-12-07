<script setup lang="ts">
import { computed } from "vue";
import type { OptionLetter } from "@/types";
import AnswerLabel from "../lozenge/AnswerLabel.vue";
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

// Longer answers are squeezed narrower to fit.
const squeeze = computed(() => {
  const length = props.answer.length;
  if (length >= 35) return 0.5;
  if (length >= 25) return 0.6;
  if (length >= 15) return 0.8;
  return 0.9;
});
</script>

<template>
  <Lozenge class="answer-lozenge" :class="{ locked, correct }" :fill="fill" :glow="glow">
    <AnswerLabel
      class="answer-content"
      :class="{ hidden: !visible && !dimmed, dimmed: !visible && dimmed }"
      :letter="letter"
      :answer="answer"
      :squeeze="squeeze"
    />
  </Lozenge>
</template>

<style scoped>
.answer-lozenge {
  flex: 1;
  height: 100%;
}

.answer-content {
  opacity: 1;
  --inset: 28px;
  --diamond-width: 20px;
  --diamond-height: 16px;
  --diamond-gap: 2px;
  --letter-size: 55px;
  --letter-width: 50px;
  --text-size: 60px;
}

.answer-content.hidden {
  opacity: 0;
}

.answer-content.dimmed {
  opacity: 0.3;
}

.locked .answer-content,
.correct .answer-content {
  --mark-colour: white;
  --text-colour: black;
}
</style>
