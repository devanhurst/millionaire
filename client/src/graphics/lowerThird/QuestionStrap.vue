<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef, watch } from "vue";
import type { OptionLetter, QuestionState } from "@/types";
import AnswerLozenge from "./AnswerLozenge.vue";
import { hasBreaks, questionLines } from "@/lib/questionText";
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";
import LifelineLogo from "./LifelineLogo.vue";

// With no question the lozenges stay up, empty, as they do on the studio
// screens. `previewHidden` dims rather than hides unrevealed answers, for the
// host's eyes only.
const props = defineProps<{ questionState: QuestionState; previewHidden?: boolean }>();

const flash = ref(true);
// Each on/off phase lasts 1/6 s: exactly 4 frames at 24fps and 5 at 30fps, so
// the flash lands on whole frames either way and survives capture or encoding.
const FLASH_PHASE_MS = 1000 / 6;
const flashTimer = setInterval(() => (flash.value = !flash.value), FLASH_PHASE_MS);
onUnmounted(() => clearInterval(flashTimer));

// Switch the Question's reveal flashes, then holds steady green until the new
// question comes in.
const SWITCH_FLASH_MS = 1000;
const steady = ref(false);
watch(
  () => props.questionState.switchPhase,
  (phase, _, onCleanup) => {
    steady.value = false;
    if (phase !== "revealed") return;
    const timer = setTimeout(() => (steady.value = true), SWITCH_FLASH_MS);
    onCleanup(() => clearTimeout(timer));
  },
  { immediate: true },
);

// The new question then flips in: the answers go at once, and a moment later
// the question's lozenge turns edge-on with the old text and back with the new.
const FLIP_HOLD_MS = 330;
const FLIP_HALF_MS = 200;
const questionLozenge = useTemplateRef<InstanceType<typeof Lozenge>>("questionLozenge");
const text = computed(() => props.questionState.question?.text ?? "");
const rawText = ref(text.value);
let flip: Animation | null = null;

const turn = (from: number, to: number, delay: number, easing: string) => {
  const element = questionLozenge.value?.$el as HTMLElement | undefined;
  flip =
    element?.animate(
      [from, to].map((angle) => ({ transform: `perspective(1600px) rotateX(${angle}deg)` })),
      { duration: FLIP_HALF_MS, delay, easing, fill: "forwards" },
    ) ?? null;
  return flip;
};

function stopFlip() {
  const running = flip;
  flip = null;
  running?.cancel();
}

watch([text, () => props.questionState.switchPhase], ([next, phase], [, before]) => {
  if (flip && phase === "switched" && before === "switched") return;
  stopFlip();
  const away = phase === "switched" && before === "revealed" ? turn(0, 90, FLIP_HOLD_MS, "ease-in") : null;
  if (!away) {
    rawText.value = next;
    return;
  }
  away.onfinish = () => {
    rawText.value = text.value;
    const back = turn(-90, 0, 0, "ease-out");
    // Held edge-on until the turn back takes over, so no frame shows it flat.
    away.cancel();
    if (back)
      back.onfinish = () => {
        stopFlip();
        rawText.value = text.value;
      };
  };
});
onUnmounted(stopFlip);

const explicitBreaks = computed(() => hasBreaks(rawText.value));
const questionText = computed(() => questionLines(rawText.value).join(" "));

const questionRows = computed(() => {
  if (explicitBreaks.value) return questionLines(rawText.value);
  const text = questionText.value;
  if (text.length < 60) return [text];
  let middle = Math.ceil(text.length / 2);
  while (middle < text.length && text[middle] !== " ") middle++;
  return [text.slice(0, middle), text.slice(middle + 1)];
});

const textWeight = computed(() => {
  // Explicit lines are sized by the longest one, as two balanced rows would be.
  const length = explicitBreaks.value
    ? Math.max(...questionRows.value.map((row) => row.length)) * 2
    : questionText.value.length;
  if (length > 180) return "ultra-condensed";
  if (length > 120) return "condensed";
  return "";
});

// Double Dip can follow a switch, and takes its logo's place.
const logo = computed(() => {
  if (props.questionState.doubleDip) return "double-dip";
  return props.questionState.switchPhase ? "switch-the-question" : null;
});

const rows: OptionLetter[][] = [
  ["A", "B"],
  ["C", "D"],
];

const isCorrect = (letter: OptionLetter) =>
  props.questionState.question?.correctAnswer === letter &&
  (props.questionState.answerRevealed || props.questionState.switchPhase === "revealed") &&
  (flash.value || steady.value);
</script>

<template>
  <div class="question-strap">
    <LozengeRow class="question-row">
      <Lozenge ref="questionLozenge" class="question--lozenge">
        <div class="question-text" :class="textWeight">
          <div v-for="(row, index) in questionRows" :key="index" class="question-row-text">
            {{ row }}
          </div>
        </div>
      </Lozenge>
    </LozengeRow>
    <div class="answers">
      <LozengeRow v-for="row in rows" :key="row.join()" class="answers-row">
        <AnswerLozenge
          :letter="row[0]"
          :answer="questionState.question?.answers[row[0]] ?? ''"
          :visible="questionState.answerVisibility[row[0]]"
          :dimmed="previewHidden && !!questionState.question"
          :missed="questionState.doubleDip?.wrongAnswer === row[0]"
          :correct="isCorrect(row[0])"
          :locked="questionState.lockedAnswer === row[0]"
        />
        <div class="joint" />
        <AnswerLozenge
          :letter="row[1]"
          :answer="questionState.question?.answers[row[1]] ?? ''"
          :visible="questionState.answerVisibility[row[1]]"
          :dimmed="previewHidden && !!questionState.question"
          :missed="questionState.doubleDip?.wrongAnswer === row[1]"
          :correct="isCorrect(row[1])"
          :locked="questionState.lockedAnswer === row[1]"
        />
      </LozengeRow>
      <Transition name="logo">
        <LifelineLogo v-if="logo" :key="logo" :lifeline="logo" />
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.question-strap {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-family: "Conduit";
}

/* Point to point, the question spans the middle of the frame and the answers
   share the same width, with a short joint between each pair. */
.question-row,
.answers-row {
  padding: 0 340px;
}

.question-row {
  height: 139px;
}

.question--lozenge {
  flex: 1;
}

.question-text {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1600px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: white;
  text-align: center;
  font-size: 52px;
  padding-top: 10px;
  transform: translateX(-50%) scale(0.9, 1);
}

.question-text.condensed {
  transform: translateX(-50%) scale(0.7, 1);
}

.question-text.ultra-condensed {
  transform: translateX(-50%) scale(0.5, 1);
}

.answers {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 5px;
}

.answers-row {
  height: 88px;
}

/* As on the show, the logo zooms up from a third of its size as it fades in.
   The two keep pace, or most of the zoom would be over before it could be seen.
   It leaves with a fade alone. */
.logo-enter-active {
  transition:
    transform 0.4s ease-in-out,
    opacity 0.4s ease-in-out;
}

.answers .logo-enter-from {
  transform: translate(-50%, -50%) scale(0.3);
}

.logo-leave-active {
  transition: opacity 0.3s ease-in-out;
}

.logo-enter-from,
.logo-leave-to {
  opacity: 0;
}

.joint {
  position: relative;
  width: 30px;
  flex-shrink: 0;
}

.joint::before {
  content: "";
  position: absolute;
  left: -2px;
  right: -2px;
  top: 50%;
  height: 5px;
  transform: translateY(-50%);
  background: #ade1f6;
}
</style>
