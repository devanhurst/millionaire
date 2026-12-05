<script setup lang="ts">
import { computed } from "vue";
import type { GameState, Question, QuestionState } from "@/types";

const props = defineProps<{
  questionState: QuestionState;
  questionStack: Question[];
  gameState: GameState;
}>();

const questionsAway = computed(() => props.questionStack.length - props.gameState.correctAnswers);

const currentWinnings = computed(() => {
  const { correctAnswers } = props.gameState;
  if (correctAnswers === 0) return 0;
  return props.questionStack[correctAnswers - 1]?.value ?? 0;
});

const playingFor = computed(() => props.questionStack[props.gameState.correctAnswers]?.value);

const lastSafetyNet = computed(() =>
  Math.max(
    0,
    ...props.questionStack
      .filter((question) => question.safety && question.value <= currentWinnings.value)
      .map((question) => question.value),
  ),
);

const lockedAnswerInfoClass = computed(() => {
  const { lockedAnswer, question } = props.questionState;
  if (!lockedAnswer) return "";
  return lockedAnswer === question?.correctAnswer ? "correct" : "incorrect";
});
</script>

<template>
  <div class="host-info">
    <div class="host-info-row">
      <div class="host-info-panel questions-away">⬆ {{ questionsAway }} Questions</div>
      <div class="host-info-panel walk-away">💰 {{ currentWinnings }}</div>
      <div class="host-info-panel answer" :class="lockedAnswerInfoClass">
        {{ lockedAnswerInfoClass === "incorrect" ? questionState.question?.correctAnswer : "" }}
      </div>
    </div>
    <div class="host-info-row">
      <div class="host-info-panel win-if-correct">✔ {{ playingFor }}</div>
      <div class="host-info-panel win-if-incorrect">𝗫 {{ lastSafetyNet }}</div>
      <div class="host-info-panel lose-if-incorrect">⬇ {{ currentWinnings - lastSafetyNet }}</div>
    </div>
    <div class="host-info-row">
      <div v-if="questionState.question?.questionNote" class="host-info-panel note">
        <span>Question Note</span>
        <br />
        {{ questionState.question.questionNote }}
      </div>
      <div
        v-if="questionState.lockedAnswer && questionState.question?.answerNote"
        class="host-info-panel note"
      >
        <span>Answer Note</span>
        <br />
        {{ questionState.question.answerNote }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.host-info {
  display: flex;
  flex-direction: column;
}

.host-info-row {
  display: flex;
  flex-direction: row;
}

.host-info-panel {
  width: 100%;
  margin: 5px;
  font-size: 1.5em;
  height: 3em;
  color: white;
  text-shadow: 0 0 3px black;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.questions-away {
  background-color: blue;
}

.walk-away {
  background-color: orange;
}

.win-if-correct {
  background-color: lightgreen;
}

.win-if-incorrect {
  background-color: red;
}

.lose-if-incorrect {
  background-color: lightblue;
}

.answer {
  background-color: blue;
}

.answer.correct {
  background-color: green;
}

.answer.incorrect {
  background-color: red;
}

.note {
  box-sizing: content-box;
  border: 2px solid grey;
  padding: 5px;
}
</style>
