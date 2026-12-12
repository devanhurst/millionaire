<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import QuestionStrap from "../lowerThird/QuestionStrap.vue";
import FastestFingerDrawer from "./FastestFingerDrawer.vue";
import FastestFingerBoard from "./FastestFingerBoard.vue";
import JoinPrompt from "../JoinPrompt.vue";
import { fastestFingerQuestionState } from "./questionState";

// The Fastest Finger graphics: how to join while the rules are explained,
// then the question in the main game's strap while the contestants answer,
// then the order drawer, then the results board.
const round = computed(() => state.fastestFinger);
const strap = computed(() => ["question", "answering"].includes(round.value.phase) && !!round.value.question);
const questionState = computed(() => fastestFingerQuestionState(round.value));
</script>

<template>
  <div class="fastest-finger">
    <JoinPrompt :shown="round.phase === 'rules'" verb="play" />
    <div v-if="strap" class="question-frame">
      <QuestionStrap :question-state="questionState" />
    </div>
    <FastestFingerDrawer />
    <FastestFingerBoard v-if="round.phase === 'board' || round.phase === 'results'" />
  </div>
</template>

<style scoped>
.fastest-finger {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.question-frame {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: end;
  padding-bottom: 50px;
}
</style>
