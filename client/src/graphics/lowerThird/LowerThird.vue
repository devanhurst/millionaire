<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { formatMoney, formatRung } from "@/lib/money";
import QuestionStrap from "./QuestionStrap.vue";
import { lifelinesInGame } from "@/lib/lifelines";
import MoneyStrap from "./MoneyStrap.vue";
import TotalPrizeStrap from "./TotalPrizeStrap.vue";
import ValueLozenge from "./ValueLozenge.vue";
import LifelinesLozenge from "./LifelinesLozenge.vue";
import MillionaireStrap from "./MillionaireStrap.vue";
import PhoneAFriend from "../PhoneAFriend.vue";
import AskTheAudience from "../AskTheAudience.vue";
import FastestFinger from "../fastestFinger/FastestFinger.vue";

// The main game graphic. The lifeline graphics ride along because they only
// ever appear with a question up. Fastest Finger takes the stage while it plays.
const questionValue = computed(() => formatMoney(state.question.question?.value ?? 0));
// The value lozenge reads as the money tree's rung does: "$1 MILLION" at the top.
const lozengeValue = computed(() => {
  const question = state.question.question;
  if (!question) return "";
  const topNumber = Math.max(...state.questionStack.filter((q) => q.value !== 0).map((q) => q.number));
  return formatRung(question.value, question.number === topNumber);
});
const totalPrize = computed(() => formatMoney(state.presentation.totalPrize ?? 0));
</script>

<template>
  <div class="lower-third">
    <template v-if="state.question.question && state.fastestFinger.phase === 'idle'">
      <div v-if="state.presentation.millionaire" class="strap-frame">
        <MillionaireStrap :name="state.game.contestant" :title="state.settings.millionaireTitle" />
      </div>
      <div v-else-if="state.presentation.totalPrize !== null" class="strap-frame">
        <TotalPrizeStrap :value="totalPrize" />
      </div>
      <div v-else-if="state.presentation.moneyStrap" class="strap-frame">
        <MoneyStrap :value="questionValue" />
      </div>
      <div v-else class="question-frame">
        <QuestionStrap :question-state="state.question" />
      </div>
    </template>
    <ValueLozenge
      :value="lozengeValue"
      :shown="
        state.presentation.valueShown &&
        !!state.question.question &&
        !state.question.answerRevealed &&
        !state.question.walkedAway &&
        state.fastestFinger.phase === 'idle'
      "
    />
    <LifelinesLozenge
      :lifelines="lifelinesInGame(state)"
      :shown="
        state.presentation.lifelinesShown &&
        !!state.question.question &&
        state.fastestFinger.phase === 'idle'
      "
    />
    <PhoneAFriend />
    <AskTheAudience />
    <FastestFinger />
  </div>
</template>

<style scoped>
.lower-third {
  position: absolute;
  inset: 0;
}

.question-frame {
  aspect-ratio: 16 / 9;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: end;
  padding-bottom: 50px;
}

.strap-frame {
  aspect-ratio: 16 / 9;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: end;
  padding-bottom: 70px;
  font-family: "Conduit";
}
</style>
