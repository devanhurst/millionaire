<script setup lang="ts">
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";
import Gem from "../lozenge/Gem.vue";
import { LOZENGE_FILLS } from "../lozenge/fills";

defineProps<{ value: string }>();
</script>

<template>
  <LozengeRow class="money-strap" :line="7">
    <Lozenge class="money-strap--lozenge" :fill="LOZENGE_FILLS.money" :border="5.5">
      <template #fill>
        <div class="money-strap--layer money-strap--right" :style="{ background: LOZENGE_FILLS.moneyRight }" />
        <div class="money-strap--layer" :style="{ background: LOZENGE_FILLS.moneyRays }" />
      </template>
      <div class="money-strap--text-container">
        <Gem class="money-strap--gem" />
        <div class="money-strap--text">{{ value }}</div>
        <Gem class="money-strap--gem" />
      </div>
    </Lozenge>
  </LozengeRow>
</template>

<style scoped>
.money-strap {
  height: 173px;
  padding: 0 371px 0 389px;
}

.money-strap--lozenge {
  flex: 1;
}

.money-strap--layer {
  position: absolute;
  inset: 0;
}

/* The right side's colours fade in across the middle, with no seam. */
.money-strap--right {
  mask-image: linear-gradient(to right, transparent 42%, black 60%);
}

/* Centred on the frame, as the strap sits a little right of centre. */
.money-strap--text-container {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -389px;
  right: -371px;
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
}

.money-strap--gem {
  margin-inline: 40px;
}

.money-strap--text {
  font-family: "Copperplate";
  font-size: 116px;
  letter-spacing: 4px;
  color: #eda850;
  text-shadow:
    0 0 6px rgb(0 0 0 / 55%),
    0 0 14px rgb(243 155 28 / 45%);
}
</style>
