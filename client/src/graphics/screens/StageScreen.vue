<script setup lang="ts">
import { state } from "@/state/store";
import QuestionStrap from "../lowerThird/QuestionStrap.vue";
import MoneyTreeLadder from "../moneyTree/MoneyTreeLadder.vue";
import AudienceGraph from "../lifelines/AudienceGraph.vue";
import PhoneAFriendClock from "../lifelines/PhoneAFriendClock.vue";
import { usePhoneAFriendClock } from "../lifelines/usePhoneAFriendClock";

// The studio monitors: the question across the top, the money tree on the
// right, and each lifeline's outcome once it has been used. The host's copy
// adds its own panel through the `info` slot and sees unrevealed answers dimmed.
defineProps<{ previewHidden?: boolean }>();

const phoneAFriend = usePhoneAFriendClock();
</script>

<template>
  <div class="stage-screen">
    <div class="question-area">
      <QuestionStrap :question-state="state.question" :preview-hidden="previewHidden" />
    </div>
    <div class="lower">
      <div class="details">
        <div v-if="$slots.info" class="info"><slot name="info" /></div>
        <div class="lifelines">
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
  padding-top: 30px;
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
  gap: 30px;
  padding: 0 30px 30px;
  min-width: 0;
}

.info {
  width: 760px;
  flex-shrink: 0;
}

.lifelines {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 60px;
  zoom: 0.85;
}

.tree {
  width: 470px;
  display: flex;
  justify-content: center;
  align-items: center;
  background-image:
    linear-gradient(rgb(0 0 0 / 30%), rgb(0 0 0 / 30%)),
    url("../../assets/images/money-tree/bg.png");
  background-size: cover;
  background-position: left center;
  border-top-left-radius: 12px;
}

.tree > * {
  zoom: 0.62;
}
</style>
