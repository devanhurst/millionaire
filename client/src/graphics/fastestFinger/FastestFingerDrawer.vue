<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { OPTION_LETTERS } from "@/types";
import { plainQuestion, questionLines } from "@/lib/questionText";
import AnswerLabel from "../lozenge/AnswerLabel.vue";
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";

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

// Longer answers are squeezed narrower to fit.
const squeeze = (answer: string) => {
  if (answer.length >= 35) return 0.55;
  if (answer.length >= 25) return 0.72;
  return 0.9;
};
</script>

<template>
  <div class="drawer" :class="{ open }">
    <div class="panel">
      <div class="question" :class="{ long: plainQuestion(round.question?.text ?? '').length > 110 }">
        <div v-for="(line, index) in questionLines(round.question?.text ?? '')" :key="index">{{ line }}</div>
      </div>
    </div>
    <div class="answers">
      <LozengeRow v-for="(place, index) in places" :key="index" class="answer" :class="{ shown: !!place.letter }">
        <Lozenge class="answer-shape" glow="left">
          <AnswerLabel
            v-if="place.letter"
            class="answer-content"
            :letter="place.letter"
            :answer="place.answer"
            :squeeze="squeeze(place.answer)"
          />
        </Lozenge>
      </LozengeRow>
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
  /* The money tree's background, dimmed the same way. */
  background-image:
    linear-gradient(rgb(0 0 0 / 30%), rgb(0 0 0 / 30%)),
    url("../../assets/images/money-tree/bg.webp");
  background-size: cover;
  background-position: left center;
}

.question {
  position: absolute;
  top: 70px;
  left: 50px;
  right: 60px;
  color: white;
  font-size: 66px;
  line-height: 1.12;
  filter: drop-shadow(0 2px 3px #000a);
}

.question.long {
  font-size: 54px;
}

.answers {
  position: absolute;
  top: 530px;
  left: 70px;
  right: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

/* Each answer's point reaches just past the drawer's edge; its line runs
   off the frame's right edge. */
.answer {
  height: 88px;
  padding-right: 60px;
  color: white;
  transform: translateX(1000px);
  transition: transform 0.6s cubic-bezier(0.2, 0.7, 0.2, 1);
}

.answer.shown {
  transform: translateX(0);
}

.answer-shape {
  flex: 1;
}

.answer-content {
  --inset: 32px;
  --diamond-width: 18px;
  --diamond-height: 14px;
  --diamond-gap: 6px;
  --letter-size: 54px;
  --letter-gap: 14px;
  --text-size: 58px;
}
</style>
