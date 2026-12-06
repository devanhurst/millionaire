<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { OPTION_LETTERS } from "@/types";

// The order drawer: pulled in from the right with the question, then the
// answers come in one at a time, in the correct order.
const round = computed(() => state.fastestFinger);
const open = computed(() => round.value.phase === "order");
const places = computed(() =>
  OPTION_LETTERS.map((_, index) => {
    const letter = index < round.value.revealed ? round.value.question?.order[index] : undefined;
    return { letter, answer: letter ? round.value.question?.answers[letter] ?? "" : "" };
  }),
);

const textWeight = (answer: string) => {
  if (answer.length >= 35) return "ultra-condensed";
  if (answer.length >= 25) return "condensed";
  return "";
};
</script>

<template>
  <div class="drawer" :class="{ open }">
    <div class="panel">
      <div class="question" :class="{ long: (round.question?.text.length ?? 0) > 110 }">
        {{ round.question?.text }}
      </div>
    </div>
    <div class="answers">
      <div v-for="(place, index) in places" :key="index" class="answer" :class="{ shown: !!place.letter }">
        <template v-if="place.letter">
          <span class="diamond">◆</span>
          <span class="letter">{{ place.letter }}:</span>
          <span class="text" :class="textWeight(place.answer)">{{ place.answer }}</span>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The drawer's left edge sits a little past centre; the answers reach
   further left, over the camera, as they do on the show. */
.drawer {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 990px;
  right: 0;
  font-family: "Conduit";
  transform: translateX(1000px);
  transition: transform 0.9s cubic-bezier(0.2, 0.7, 0.2, 1);
}

.drawer.open {
  transform: translateX(0);
}

.panel {
  position: absolute;
  inset: 0 0 0 110px;
  border-left: 3px solid #c9dcff;
  box-shadow: -4px 0 18px #0a1a6080;
  background:
    radial-gradient(circle at 92% 58%, #e6efff 0%, #8fa8ff55 10%, transparent 38%),
    repeating-conic-gradient(from 0deg at 92% 58%, #a9c0ff1c 0deg 3deg, transparent 3deg 11deg),
    radial-gradient(ellipse at 80% 60%, #3f4fb8 0%, #1d2878 45%, #0b1146 100%);
}

.question {
  position: absolute;
  top: 70px;
  left: 50px;
  right: 60px;
  color: white;
  font-size: 66px;
  line-height: 1.12;
  text-shadow: 0 2px 6px #000a;
}

.question.long {
  font-size: 54px;
}

.answers {
  position: absolute;
  top: 650px;
  left: 0;
  right: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

/* The lozenge is the main game's right-hand answer, stretched so its
   right end lands near the frame's edge. */
.answer {
  position: relative;
  height: 88px;
  display: flex;
  align-items: center;
  padding-left: 60px;
  color: white;
  background-image: url("../../assets/images/lozenges/answer-right.png");
  background-repeat: no-repeat;
  background-size: 1240px 88px;
  transform: translateX(1000px);
  transition: transform 0.6s cubic-bezier(0.2, 0.7, 0.2, 1);
}

.answer.shown {
  transform: translateX(0);
}

.diamond {
  color: #f39b1c;
  font-size: 34px;
  transform: scale(1, 0.8);
  margin-right: 10px;
}

.letter {
  color: #f39b1c;
  font-size: 54px;
  margin-right: 14px;
}

.text {
  font-size: 58px;
  letter-spacing: -1px;
  white-space: nowrap;
  transform: scale(0.9, 1);
  transform-origin: left;
}

.text.condensed {
  transform: scale(0.72, 1);
}

.text.ultra-condensed {
  transform: scale(0.55, 1);
}
</style>
