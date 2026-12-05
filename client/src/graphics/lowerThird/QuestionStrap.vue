<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import type { OptionLetter, QuestionState } from "@/types";
import AnswerLozenge from "./AnswerLozenge.vue";

// With no question the lozenges stay up, empty, as they do on the studio
// screens. `previewHidden` dims rather than hides unrevealed answers, for the
// host's eyes only.
const props = defineProps<{ questionState: QuestionState; previewHidden?: boolean }>();

const flash = ref(true);
const flashTimer = setInterval(() => (flash.value = !flash.value), 125);
onUnmounted(() => clearInterval(flashTimer));

const questionText = computed(() => props.questionState.question?.text ?? "");

const questionRows = computed(() => {
  const text = questionText.value;
  if (text.length < 60) return [text];
  let middle = Math.ceil(text.length / 2);
  while (middle < text.length && text[middle] !== " ") middle++;
  return [text.slice(0, middle), text.slice(middle + 1)];
});

const textWeight = computed(() => {
  const length = questionText.value.length;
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
    <div class="question--lozenge">
      <div class="question-text-container">
        <div class="question-text" :class="textWeight">
          <div v-for="(row, index) in questionRows" :key="index" class="question-row">
            {{ row }}
          </div>
        </div>
      </div>
    </div>
    <div class="answers">
      <div v-for="row in rows" :key="row.join()" class="answers-row">
        <AnswerLozenge
          v-for="letter in row"
          :key="letter"
          :letter="letter"
          :answer="questionState.question?.answers[letter] ?? ''"
          :visible="questionState.answerVisibility[letter]"
          :dimmed="previewHidden && !!questionState.question"
          :correct="isCorrect(letter)"
          :locked="questionState.lockedAnswer === letter"
        />
      </div>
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

.question--lozenge {
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  height: 139px;
  background-image: url("../../assets/images/lozenges/question-strap.png");
  background-repeat: no-repeat;
}

.question-text-container {
  display: flex;
  flex-direction: row;
  justify-content: center;
}

.question-text {
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: white;
  width: 1600px;
  text-align: center;
  font-size: 52px;
  margin-top: 10px;
  transform: scale(0.9, 1);
}

.question-text.condensed {
  transform: scale(0.7, 1);
}

.question-text.ultra-condensed {
  transform: scale(0.5, 1);
}

.answers {
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 5px;
}

.answers-row {
  display: flex;
  flex-direction: row;
  height: 88px;
  width: 100%;
}
</style>
