<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { state, writerNow } from "@/state/store";
import { lifelinesInGame } from "@/lib/lifelines";
import { formatRung } from "@/lib/money";
import { climbDuration, rulesLadder } from "@/lib/rulesLadder";
import LifelineIcons from "./LifelineIcons.vue";

const steps = computed(() => state.questionStack.filter((question) => question.value !== 0));
// The final question is the only rung that may read "$1 MILLION".
const topNumber = computed(() => Math.max(...steps.value.map((question) => question.number)));

// While the money tree climbs for the rules, a clock ticks until it is done.
const now = ref(writerNow());
let ticker: ReturnType<typeof setInterval> | null = null;
const stopTicking = () => {
  if (ticker) clearInterval(ticker);
  ticker = null;
};
watch(
  () => state.presentation.rules?.climbStartedAt ?? null,
  (startedAt) => {
    stopTicking();
    now.value = writerNow();
    if (startedAt === null) return;
    const endsAt = startedAt + climbDuration(state.questionStack.length);
    ticker = setInterval(() => {
      now.value = writerNow();
      if (now.value > endsAt) stopTicking();
    }, 25);
  },
  { immediate: true },
);
onUnmounted(stopTicking);

// The rules show the tree as though a level were won; otherwise it's the game's.
const look = computed(
  () =>
    (state.presentation.rules && rulesLadder(state.presentation.rules, state.questionStack.length, now.value)) ?? {
      reached: state.game.correctAnswers,
      boxed: true,
    },
);
const currentStep = computed(() => look.value.reached);
</script>

<template>
  <div class="money-tree-ladder">
    <LifelineIcons :lifelines="lifelinesInGame(state)" />
    <div class="money-tree--steps">
      <div
        v-for="question in steps"
        :key="question.number"
        class="money-tree--step"
        :class="{ safety: question.safety, selected: question.number === currentStep && look.boxed }"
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
        <div class="money-tree--step-amount">{{ formatRung(question.value, question.number === topNumber) }}</div>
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
  letter-spacing: 2px;
}

/* Shadows are filters on the text, not text-shadow, which OBS's browser source
   on Windows drops. A drop-shadow's blur is a standard deviation, so it takes
   half the radius text-shadow does. They go on the number and amount rather than the row, so
   the selected row's orange box doesn't cast one. */
.money-tree--step-number,
.money-tree--step-amount {
  filter: drop-shadow(0 0 5px black);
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
  filter: drop-shadow(0 0 3px white) drop-shadow(0 0 8px white) drop-shadow(0 0 15px white);
}

.money-tree--step.safety {
  color: white;
}

.money-tree--step.selected {
  background-color: #f39b1c;
}

.money-tree--step.selected .money-tree--step-number {
  color: white;
  filter: drop-shadow(0 0 1.5px white);
}

.money-tree--step.selected .money-tree--step-amount {
  color: black;
  filter: drop-shadow(0 0 1.5px black);
}
</style>
