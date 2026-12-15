<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import type { OptionLetter, QuestionState } from "@/types";
import AnswerLozenge from "./AnswerLozenge.vue";
import { hasBreaks, questionLines } from "@/lib/questionText";
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";

// With no question the lozenges stay up, empty, as they do on the studio
// screens. `previewHidden` dims rather than hides unrevealed answers, for the
// host's eyes only.
const props = defineProps<{ questionState: QuestionState; previewHidden?: boolean }>();

const flash = ref(true);
// Each on/off phase lasts 1/6 s: exactly 4 frames at 24fps and 5 at 30fps, so
// the flash lands on whole frames either way and survives capture or encoding.
const FLASH_PHASE_MS = 1000 / 6;
const flashTimer = setInterval(() => (flash.value = !flash.value), FLASH_PHASE_MS);
onUnmounted(() => clearInterval(flashTimer));

const rawText = computed(() => props.questionState.question?.text ?? "");
const explicitBreaks = computed(() => hasBreaks(rawText.value));
const questionText = computed(() => questionLines(rawText.value).join(" "));

const questionRows = computed(() => {
  if (explicitBreaks.value) return questionLines(rawText.value);
  const text = questionText.value;
  if (text.length < 60) return [text];
  let middle = Math.ceil(text.length / 2);
  while (middle < text.length && text[middle] !== " ") middle++;
  return [text.slice(0, middle), text.slice(middle + 1)];
});

const textWeight = computed(() => {
  // Explicit lines are sized by the longest one, as two balanced rows would be.
  const length = explicitBreaks.value
    ? Math.max(...questionRows.value.map((row) => row.length)) * 2
    : questionText.value.length;
  if (length > 180) return "ultra-condensed";
  if (length > 120) return "condensed";
  return "";
});

const rows: OptionLetter[][] = [
  ["A", "B"],
  ["C", "D"],
];

const isCorrect = (letter: OptionLetter) =>
  props.questionState.question?.correctAnswer === letter &&
  props.questionState.answerRevealed &&
  flash.value;
</script>

<template>
  <div class="question-strap">
    <LozengeRow class="question-row">
      <Lozenge class="question--lozenge">
        <div class="question-text" :class="textWeight">
          <div v-for="(row, index) in questionRows" :key="index" class="question-row-text">
            {{ row }}
          </div>
        </div>
      </Lozenge>
    </LozengeRow>
    <div class="answers">
      <LozengeRow v-for="row in rows" :key="row.join()" class="answers-row">
        <AnswerLozenge
          :letter="row[0]"
          :answer="questionState.question?.answers[row[0]] ?? ''"
          :visible="questionState.answerVisibility[row[0]]"
          :dimmed="previewHidden && !!questionState.question"
          :correct="isCorrect(row[0])"
          :locked="questionState.lockedAnswer === row[0]"
        />
        <div class="joint" />
        <AnswerLozenge
          :letter="row[1]"
          :answer="questionState.question?.answers[row[1]] ?? ''"
          :visible="questionState.answerVisibility[row[1]]"
          :dimmed="previewHidden && !!questionState.question"
          :correct="isCorrect(row[1])"
          :locked="questionState.lockedAnswer === row[1]"
        />
      </LozengeRow>
    </div>
  </div>
</template>

<style scoped>
.question-strap {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-family: "Conduit";
}

/* Point to point, the question spans the middle of the frame and the answers
   share the same width, with a short joint between each pair. */
.question-row,
.answers-row {
  padding: 0 340px;
}

.question-row {
  height: 139px;
}

.question--lozenge {
  flex: 1;
}

.question-text {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1600px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: white;
  text-align: center;
  font-size: 52px;
  padding-top: 10px;
  transform: translateX(-50%) scale(0.9, 1);
}

.question-text.condensed {
  transform: translateX(-50%) scale(0.7, 1);
}

.question-text.ultra-condensed {
  transform: translateX(-50%) scale(0.5, 1);
}

.answers {
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 5px;
}

.answers-row {
  height: 88px;
}

.joint {
  position: relative;
  width: 30px;
  flex-shrink: 0;
}

.joint::before {
  content: "";
  position: absolute;
  left: -2px;
  right: -2px;
  top: 50%;
  height: 5px;
  transform: translateY(-50%);
  background: #ade1f6;
}
</style>
