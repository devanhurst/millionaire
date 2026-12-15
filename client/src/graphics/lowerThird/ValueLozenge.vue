<script setup lang="ts">
import Lozenge from "../lozenge/Lozenge.vue";
import Gem from "../lozenge/Gem.vue";
import { LOZENGE_FILLS } from "../lozenge/fills";

// The current question's value, in a lozenge at the top right that slides in
// from the edge of the frame and back out again.
defineProps<{ value: string; shown: boolean }>();
</script>

<template>
  <div class="value-frame">
    <Transition name="slide">
      <div v-if="shown" class="value">
        <div class="line" />
        <Lozenge class="lozenge" :fill="LOZENGE_FILLS.idle" :border="5">
          <div class="content">
            <Gem :width="26" />
            <span class="amount">{{ value }}</span>
            <Gem :width="26" />
          </div>
        </Lozenge>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.value-frame {
  position: absolute;
  top: 64px;
  right: 0;
  width: 560px;
  height: 80px;
  overflow: hidden;
  pointer-events: none;
}

.value {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  /* The line runs on to the edge of the frame, as it does on the show. */
  padding-left: 60px;
}

.line {
  position: absolute;
  left: 60px;
  right: 0;
  top: 50%;
  height: 4px;
  transform: translateY(-50%);
  background: #338cd3;
}

.lozenge {
  position: relative;
  width: 330px;
  height: 72px;
  margin-top: 0;
}

.content {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
}

.amount {
  font-family: "Copperplate";
  font-size: 44px;
  letter-spacing: 2px;
  color: #fff;
  filter: drop-shadow(0 0 3px rgb(0 0 0 / 55%));
}

.slide-enter-active,
.slide-leave-active {
  transition:
    transform 0.6s cubic-bezier(0.22, 0.8, 0.3, 1),
    opacity 0.45s ease;
}

.slide-enter-from,
.slide-leave-to {
  transform: translateX(110%);
  opacity: 0;
}
</style>
