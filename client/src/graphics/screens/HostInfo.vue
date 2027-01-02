<script setup lang="ts">
import { computed } from "vue";
import { formatMoney } from "@/lib/money";
import { ladderStats } from "@/lib/ladderStats";
import { hostAwaitsAnswer, secondAnswerToCome } from "@/lib/lifelines";
import type { GameState, Question, QuestionState } from "@/types";

const props = defineProps<{
  questionState: QuestionState;
  questionStack: Question[];
  gameState: GameState;
}>();

const money = (value: number) => formatMoney(value);
const stats = computed(() => ladderStats(props.questionStack, props.gameState.correctAnswers));

const switching = computed(() => ["placed", "revealed"].includes(props.questionState.switchPhase ?? ""));

const awaitsAnswer = computed(() => hostAwaitsAnswer(props.questionState));

const lockedAnswerInfoClass = computed(() => {
  const { lockedAnswer, question, walkedAway } = props.questionState;
  if (awaitsAnswer.value) return "";
  // Walking away or switching the question shows the host the correct answer,
  // ready to reveal.
  if (!lockedAnswer) return (walkedAway || switching.value) && question ? "walked" : "";
  return lockedAnswer === question?.correctAnswer ? "correct" : "incorrect";
});

// Double Dip's first answer shows as right or wrong, but with a second to come,
// nothing says what the right one is.
const secondToCome = computed(() => secondAnswerToCome(props.questionState));

const showCorrectLetter = computed(
  () => !secondToCome.value && ["incorrect", "walked"].includes(lockedAnswerInfoClass.value),
);
</script>

<template>
  <div class="host-info">
    <div class="host-info-grid">
      <div class="host-info-panel questions-away">
        {{ $t("graphics.questionsAway", { count: stats.questionsAway }, stats.questionsAway) }}
      </div>
      <div class="host-info-panel won">{{ $t("graphics.won", { value: money(stats.banked) }) }}</div>
      <div class="host-info-cell">
        <div class="answer" :class="lockedAnswerInfoClass">
          {{ showCorrectLetter ? questionState.question?.correctAnswer : "" }}
        </div>
      </div>
      <div class="host-info-panel playing-for">{{ $t("graphics.playingFor", { value: money(stats.playingFor ?? 0) }) }}</div>
      <div class="host-info-panel lose">{{ $t("graphics.ifIncorrect", { value: money(stats.guaranteed) }) }}</div>
      <div class="host-info-panel risk">{{ $t("graphics.atRisk", { value: money(stats.atRisk) }) }}</div>
    </div>
    <div class="host-info-row">
      <div v-if="questionState.question?.questionNote" class="host-info-panel note">
        <span>{{ $t("graphics.questionNote") }}</span>
        <br />
        {{ questionState.question.questionNote }}
      </div>
      <div
        v-if="(questionState.lockedAnswer || switching) && !awaitsAnswer && !secondToCome && questionState.question?.answerNote"
        class="host-info-panel note"
      >
        <span>{{ $t("graphics.answerNote") }}</span>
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
  gap: 10px;
  margin: 5px;
}

.host-info-grid > .host-info-panel,
.host-info-grid > .host-info-cell {
  margin: 0;
  width: auto;
  min-width: 0;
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
  background-color: gold;
  color: black;
  text-shadow: none;
}

.won {
  background-color: green;
}

.lose {
  background-color: red;
}

.risk {
  background-color: #2a9fd6;
}

.host-info-cell {
  margin: 5px;
  height: 2.6em;
  font-size: 2.2em;
  display: flex;
  align-items: center;
  justify-content: center;
}

.answer {
  width: 1.8em;
  height: 1.8em;
  background-color: grey;
  color: white;
  text-shadow: 0 0 3px black;
  display: flex;
  align-items: center;
  justify-content: center;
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
