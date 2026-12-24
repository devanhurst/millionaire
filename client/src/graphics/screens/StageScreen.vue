<script setup lang="ts">
import { state } from "@/state/store";
import { computed } from "vue";
import { formatMoney } from "@/lib/money";
import QuestionStrap from "../lowerThird/QuestionStrap.vue";
import MoneyStrap from "../lowerThird/MoneyStrap.vue";
import TotalPrizeStrap from "../lowerThird/TotalPrizeStrap.vue";
import MillionaireStrap from "../lowerThird/MillionaireStrap.vue";
import MoneyTreeLadder from "../moneyTree/MoneyTreeLadder.vue";
import AudienceGraph from "../lifelines/AudienceGraph.vue";
import PhoneAFriendClock from "../lifelines/PhoneAFriendClock.vue";
import { usePhoneAFriendClock } from "../lifelines/usePhoneAFriendClock";
import { fastestFingerQuestionState } from "../fastestFinger/questionState";

// The studio monitors: the question across the top, the money tree on the
// right, and each lifeline's outcome once it has been used. The host's copy
// adds its own panel through the `info` slot and sees unrevealed answers dimmed.
defineProps<{ previewHidden?: boolean }>();

const phoneAFriend = usePhoneAFriendClock();
// After a correct answer the money strap takes the question's place, as it
// does on the broadcast.
const strapShowing = () => !!state.question.question && state.fastestFinger.phase === "idle";
const showMillionaire = computed(() => strapShowing() && state.presentation.millionaire);
const showTotalPrize = computed(
  () => strapShowing() && state.presentation.totalPrize !== null && !showMillionaire.value,
);
const showMoneyStrap = computed(
  () => strapShowing() && state.presentation.moneyStrap && !showTotalPrize.value && !showMillionaire.value,
);
const totalPrize = computed(() => formatMoney(state.presentation.totalPrize ?? 0));
const questionValue = computed(() => formatMoney(state.question.question?.value ?? 0));
// During Fastest Finger the monitors show its question in the same strap.
const fastestFinger = computed(() => state.fastestFinger.phase !== "idle");
const questionState = computed(() =>
  fastestFinger.value ? fastestFingerQuestionState(state.fastestFinger) : state.question,
);
</script>

<template>
  <div class="stage-screen">
    <div class="question-area">
      <!-- Kept in the layout under the strap so nothing below it moves. -->
      <div :class="{ hidden: showMoneyStrap || showTotalPrize || showMillionaire }">
        <QuestionStrap :question-state="questionState" :preview-hidden="previewHidden" />
      </div>
      <div v-if="showMoneyStrap" class="money-strap">
        <MoneyStrap :value="questionValue" />
      </div>
      <div v-if="showTotalPrize" class="money-strap">
        <TotalPrizeStrap :value="totalPrize" />
      </div>
      <div v-if="showMillionaire" class="money-strap">
        <MillionaireStrap :name="state.game.contestant" :title="state.settings.millionaireTitle" />
      </div>
    </div>
    <div class="lower">
      <div class="details">
        <div v-if="$slots.info" class="info"><slot name="info" /></div>
        <div v-if="!fastestFinger" class="lifelines" :class="{ compact: $slots.info }">
          <AudienceGraph
            v-if="state.askTheAudience.resultsRevealed"
            :results="state.askTheAudience.results"
            results-revealed
          />
          <PhoneAFriendClock v-if="phoneAFriend.visible.value" :tenths-left="phoneAFriend.tenthsLeft.value" />
        </div>
      </div>
      <div class="tree">
        <MoneyTreeLadder />
      </div>
    </div>
  </div>
</template>

<style scoped>
.stage-screen {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background-color: black;
  font-family: "Conduit";
  overflow: hidden;
}

.question-area {
  position: relative;
  padding-top: 30px;
}

.hidden {
  visibility: hidden;
}

.money-strap {
  position: absolute;
  inset: 30px 0 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.lower {
  flex: 1;
  display: flex;
  min-height: 0;
  margin-top: 25px;
}

.details {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 0 30px 30px;
  min-width: 0;
}

.info {
  flex: none;
  min-width: 0;
}

.lifelines {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 60px;
  zoom: 0.85;
}

/* The host's info panel (including question and answer notes) takes vertical
   space, so shrink the lifeline graphics and pin them below it rather than
   centring them, which let the graph ride up over the notes. */
.lifelines.compact {
  align-items: flex-start;
  zoom: 0.6;
}

.tree {
  width: 470px;
  display: flex;
  justify-content: center;
  align-items: center;
  background-image:
    linear-gradient(rgb(0 0 0 / 30%), rgb(0 0 0 / 30%)),
    url("../../assets/images/money-tree/bg.webp");
  background-size: cover;
  background-position: left center;
  border-top-left-radius: 12px;
}

.tree > * {
  zoom: 0.62;
}
</style>
