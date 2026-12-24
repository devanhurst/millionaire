<script setup lang="ts">
import Lozenge from "../lozenge/Lozenge.vue";
import { LOZENGE_FILLS } from "../lozenge/fills";

// The current question's value, in a lozenge at the top right that slides in
// from the edge of the frame and back out again. It is as wide as its text, and
// its right point lines up with the question and answer lozenges'.
defineProps<{ value: string; shown: boolean }>();
</script>

<template>
  <div class="value-frame">
    <Transition name="slide">
      <div v-if="shown" class="value">
        <div class="sized">
          <Lozenge :fill="LOZENGE_FILLS.idle" :border="4.5" style="position: absolute; inset: 0" />
          <span class="amount">{{ value }}</span>
        </div>
        <div class="line" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.value-frame {
  position: absolute;
  /* As far from the top as the answers are from the bottom (50px). */
  top: 50px;
  right: 0;
  width: 900px;
  height: 70px;
  overflow: hidden;
  pointer-events: none;
}

.value {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
}

/* The line runs on from the lozenge's point to the frame's edge, 340px, as the
   question and answer rows' do. */
.line {
  width: 340px;
  height: 4px;
  background: #4a9bd9;
}

/* The points reach 0.45 of the height each side; the text sits between. */
.sized {
  position: relative;
  height: 70px;
  padding: 0 56px;
  display: flex;
  align-items: center;
}

.amount {
  position: relative;
  font-family: "Copperplate";
  font-size: 46px;
  line-height: 1;
  letter-spacing: 2px;
  white-space: nowrap;
  color: #fff;
  filter: drop-shadow(0 0 3px rgb(0 0 0 / 55%));
}

/* The same slide, at the same pace, as the Ask the Audience graph's. */
.slide-enter-active,
.slide-leave-active {
  transition: transform 1.2s ease;
}

.slide-enter-from,
.slide-leave-to {
  transform: translateX(calc(100% + 400px));
}
</style>
