<script setup lang="ts">
import type { Lifeline } from "@/types";
import Lozenge from "../lozenge/Lozenge.vue";
import LifelineEmblem from "./LifelineEmblem.vue";

// The lifelines the contestant has left, in a lozenge that covers the answers.
// It slides in from the right and carries on out to the left, at a constant
// speed all the way.
defineProps<{ lifelines: Record<Lifeline, boolean>; shown: boolean }>();

const LIFELINES: Lifeline[] = ["fifty-fifty", "phone-a-friend", "ask-the-audience"];

// The join prompt's pace (JoinPrompt.vue): 1000px in 1.2s.
const PIXELS_PER_MS = 1000 / 1200;
// From its place to just off either edge of the 1920px frame.
const TRAVEL = 1650;

// Animated by hand rather than with a CSS transition, whose fixed duration
// would change the speed when it is dismissed partway in.
function slide(element: Element, from: number, to: number, done: () => void) {
  element.getAnimations().forEach((animation) => animation.cancel());
  element.animate(
    [{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }],
    { duration: Math.abs(to - from) / PIXELS_PER_MS, easing: "linear", fill: "both" },
  ).onfinish = done;
}

const enter = (element: Element, done: () => void) => slide(element, TRAVEL, 0, done);
const leave = (element: Element, done: () => void) =>
  slide(element, new DOMMatrix(getComputedStyle(element).transform).m41, -TRAVEL, done);
</script>

<template>
  <Transition :css="false" @enter="enter" @leave="leave">
    <div v-if="shown" class="lifelines-lozenge" data-testid="lifelines-lozenge">
      <Lozenge class="shape" :border="3">
        <template #fill>
          <div class="burst" />
        </template>
        <div class="emblems">
          <LifelineEmblem
            v-for="lifeline in LIFELINES"
            :key="lifeline"
            class="emblem"
            :lifeline="lifeline"
            :used="!lifelines[lifeline]"
          />
        </div>
      </Lozenge>
    </div>
  </Transition>
</template>

<style scoped>
/* Over both rows of answers. It is wider than they are, so that its slanted
   ends still cover their points. */
.lifelines-lozenge {
  position: absolute;
  left: 270px;
  bottom: 46px;
  width: 1380px;
  height: 189px;
  pointer-events: none;
}

.shape {
  height: 100%;
}

/* A slice across the middle of the burst behind the end-of-game straps (see
   BurstBand), sized so its loops cross either side of the lifelines, as on the
   show. */
.burst {
  position: absolute;
  inset: 0;
  background: url("../../assets/images/fastest-finger/board-bg.jpg") center / 1600px auto;
}

.emblems {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 72px;
}

.emblem {
  width: 234px;
}
</style>
