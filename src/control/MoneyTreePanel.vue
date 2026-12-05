<script setup lang="ts">
import { state } from "@/state/store";
import type { Lifeline } from "@/types";
import { formatMoney } from "@/lib/money";
import { pingLifeline, setCorrectAnswers, toggleLifeline, toggleMoneyTree } from "@/state/actions";

const LIFELINES: { id: Lifeline; label: string }[] = [
  { id: "fifty-fifty", label: "50:50" },
  { id: "phone-a-friend", label: "Phone" },
  { id: "ask-the-audience", label: "Audience" },
];
</script>

<template>
  <section class="panel">
    <h2>Money Tree</h2>
    <div class="row">
      <button
        v-for="lifeline in LIFELINES"
        :key="lifeline.id"
        :disabled="!state.game.lifelines[lifeline.id]"
        @click="pingLifeline(lifeline.id)"
      >
        Ping {{ lifeline.label }}
      </button>
    </div>
    <div class="row">
      <button v-for="lifeline in LIFELINES" :key="lifeline.id" @click="toggleLifeline(lifeline.id)">
        Toggle {{ lifeline.label }}
      </button>
    </div>
    <div class="row">
      <button @click="toggleMoneyTree()">
        {{ state.presentation.moneyTreeVisible ? "Hide" : "Show" }} money tree
      </button>
    </div>
    <div class="steps">
      <label
        v-for="(question, index) in state.questionStack"
        :key="index"
        class="step"
        :class="{ current: state.game.correctAnswers === index + 1 }"
      >
        <input
          type="radio"
          name="correct-answers"
          :checked="state.game.correctAnswers === index"
          @click="setCorrectAnswers(index)"
        />
        <span class="number">{{ index + 1 }}</span>
        <span :class="{ safety: question.safety }">{{ formatMoney(question.value) }}</span>
      </label>
    </div>
  </section>
</template>

<style scoped>
.steps {
  display: flex;
  flex-direction: column-reverse;
}

.step {
  display: flex;
  gap: 1rem;
  padding: 1px 4px;
  cursor: pointer;
}

.step.current {
  background-color: #f39b1c;
  color: black;
}

.number {
  width: 1.5rem;
  text-align: right;
}

.safety {
  font-weight: bold;
}

.safety::after {
  content: " *";
}
</style>
