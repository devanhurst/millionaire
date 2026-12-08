<script setup lang="ts">
import { computed } from "vue";
import { formatMoney } from "@/lib/money";
import { ladderStats } from "@/lib/ladderStats";
import type { GameState, Question, QuestionState } from "@/types";

const props = defineProps<{
  questionState: QuestionState;
  questionStack: Question[];
  gameState: GameState;
}>();

const money = (value: number) => formatMoney(value);
const stats = computed(() => ladderStats(props.questionStack, props.gameState.correctAnswers));

const lockedAnswerInfoClass = computed(() => {
  const { lockedAnswer, question } = props.questionState;
  if (!lockedAnswer) return "";
  return lockedAnswer === question?.correctAnswer ? "correct" : "incorrect";
});
</script>

<template>
  <div class="host-info">
    <div class="host-info-grid">
      <div class="host-info-panel questions-away">{{ stats.questionsAway }} Q Away</div>
      <div class="host-info-panel playing-for">Q For: {{ money(stats.playingFor ?? 0) }}</div>
      <div class="host-info-panel got">Got: {{ money(stats.banked) }}</div>
      <div class="host-info-panel lose">Lose: {{ money(stats.guaranteed) }}</div>
      <div class="host-info-panel risk">Risk: {{ money(stats.atRisk) }}</div>
      <div class="host-info-panel answer" :class="lockedAnswerInfoClass">
        {{ lockedAnswerInfoClass === "incorrect" ? questionState.question?.correctAnswer : "" }}
      </div>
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

.host-info-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
}

.host-info-row {
  display: flex;
  flex-direction: row;
}

.host-info-panel {
  width: 100%;
  margin: 5px;
  font-size: 2.2em;
  height: 2.6em;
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

.playing-for {
  background-color: orange;
}

.got {
  background-color: green;
}

.lose {
  background-color: red;
}

.risk {
  background-color: #2a9fd6;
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
