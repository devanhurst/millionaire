<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { formatMoney } from "@/lib/money";
import LifelineIcons from "./LifelineIcons.vue";

const currentStep = computed(() => state.game.correctAnswers);
const steps = computed(() => state.questionStack.filter((question) => question.value !== 0));
// Only the top prize is written as "$1 MILLION"; a million lower down the
// tree is a plain number.
const topPrize = computed(() => Math.max(0, ...steps.value.map((question) => question.value)));
const amount = (value: number) =>
  formatMoney(value, state.settings.currency, { million: value === topPrize.value });
</script>

<template>
  <div class="money-tree-ladder">
    <LifelineIcons :lifelines="state.game.lifelines" />
    <div class="money-tree--steps">
      <div
        v-for="question in steps"
        :key="question.number"
        class="money-tree--step"
        :class="{ safety: question.safety, selected: question.number === currentStep }"
      >
        <div class="money-tree--step-number">{{ question.number }}</div>
        <div
          class="money-tree--step-diamond"
          :class="{
            visible: question.number <= currentStep,
            glowing: question.number === currentStep,
          }"
        >
          ◆
        </div>
        <div class="money-tree--step-amount">{{ amount(question.value) }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.money-tree-ladder {
  display: flex;
  flex-direction: column;
  gap: 30px;
  /* The broadcast panel's width, so the lifelines sit over the values the
     same way wherever the ladder is shown. */
  width: 750px;
}

.money-tree--steps {
  display: flex;
  flex-direction: column-reverse;
  gap: 8px;
  padding-left: 50px;
  width: 600px;
}

.money-tree--step {
  display: flex;
  flex-direction: row;
  gap: 10px;
  font-size: 44px;
  font-family: "Copperplate";
  color: #f39b1c;
  text-shadow: 0px 0px 10px black;
  letter-spacing: 2px;
}

.money-tree--step-number {
  width: 100px;
  text-align: end;
}

.money-tree--step-diamond {
  line-height: 44px;
  font-size: 44px;
  transform: scale(1, 0.7);
  color: white;
  opacity: 0;
}

.money-tree--step-diamond.visible {
  opacity: 1;
}

.money-tree--step-diamond.glowing {
  text-shadow:
    0px 0px 5px white,
    0px 0px 5px white,
    0px 0px 5px white,
    0px 0px 10px white,
    0px 0px 10px white,
    0px 0px 20px white,
    0px 0px 20px white,
    0px 0px 50px white;
}

.money-tree--step.safety {
  color: white;
}

.money-tree--step.selected {
  background-color: #f39b1c;
}

.money-tree--step.selected .money-tree--step-number {
  color: white;
  text-shadow: 0px 0px 3px white;
}

.money-tree--step.selected .money-tree--step-amount {
  color: black;
  text-shadow: 0px 0px 3px black;
}
</style>
