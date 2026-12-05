<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { OPTION_LETTERS } from "@/types";
import {
  fireNextQuestion,
  killQuestion,
  lightsDown,
  lockAnswer,
  nextQuestion,
  revealCorrectAnswer,
  toggleAnswerVisibility,
  useAskTheAudience,
  useFiftyFifty,
  usePhoneAFriend,
} from "@/state/actions";

const question = computed(() => state.question);
const revealedAnswerIsCorrect = computed(
  () =>
    question.value.answerRevealed &&
    question.value.lockedAnswer === question.value.question?.correctAnswer,
);
</script>

<template>
  <section class="panel question-panel">
    <h2>Question</h2>
    <template v-if="!question.question">
      <button @click="lightsDown()">Lights down</button>
      <button :disabled="!nextQuestion()" @click="fireNextQuestion()">
        FIRE QUESTION {{ state.game.correctAnswers + 1 }}
      </button>
    </template>
    <div v-else class="question">
      <p>{{ question.question.number }}. {{ question.question.text }}</p>
      <div class="answers">
        <div
          v-for="letter in OPTION_LETTERS"
          :key="letter"
          class="answer"
          :class="{ correct: !!question.lockedAnswer && question.question.correctAnswer === letter }"
        >
          <button @click="toggleAnswerVisibility(letter)">
            {{ question.answerVisibility[letter] ? "Hide" : "Show" }}
          </button>
          <button
            v-if="question.answerVisibility[letter]"
            class="lock"
            :class="{ locked: question.lockedAnswer === letter }"
            @click="lockAnswer(letter)"
          >
            {{ letter }}: {{ question.question.answers[letter] }}
          </button>
          <div v-else class="answer-text">{{ letter }}: {{ question.question.answers[letter] }}</div>
        </div>
      </div>
      <div v-if="!question.lockedAnswer" class="row">
        <button :disabled="!state.game.lifelines['fifty-fifty']" @click="useFiftyFifty()">
          Use 50:50
        </button>
        <button :disabled="!state.game.lifelines['phone-a-friend']" @click="usePhoneAFriend()">
          Phone-a-Friend
        </button>
        <button :disabled="!state.game.lifelines['ask-the-audience']" @click="useAskTheAudience()">
          Ask the Audience
        </button>
      </div>
      <div class="row">
        <button v-if="!question.answerRevealed" class="primary" @click="revealCorrectAnswer()">
          REVEAL CORRECT ANSWER
        </button>
        <button v-if="revealedAnswerIsCorrect" @click="lightsDown()">Lights down</button>
      </div>
      <div class="row">
        <button @click="killQuestion()">
          {{ revealedAnswerIsCorrect ? "Remove Money Strap and Proceed" : "Kill Question" }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.answers {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 10px;
}

.answer {
  display: flex;
  align-items: center;
  gap: 12px;
  border-radius: 4px;
}

.answer.correct {
  background-color: #2e7d32;
}

.lock.locked {
  background-color: #f39b1c;
  color: black;
}
</style>
