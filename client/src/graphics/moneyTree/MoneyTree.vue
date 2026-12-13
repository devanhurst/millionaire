<script setup lang="ts">
import { state } from "@/state/store";
import MoneyTreeLadder from "./MoneyTreeLadder.vue";
// Fastest Finger plays for no money, so the tree steps aside for it.
</script>

<template>
  <div class="money-tree--container">
    <div class="money-tree" :class="{ visible: state.presentation.moneyTreeVisible && state.fastestFinger.phase === 'idle' }">
      <MoneyTreeLadder />
    </div>
  </div>
</template>

<style scoped>
.money-tree--container {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: row;
  justify-content: end;
  overflow: hidden;
}

.money-tree {
  display: flex;
  flex-direction: column;
  gap: 30px;
  justify-content: center;
  /* Dimmed a little so the ladder stands out. */
  background-image:
    linear-gradient(rgb(0 0 0 / 30%), rgb(0 0 0 / 30%)),
    url("../../assets/images/money-tree/bg.webp");
  background-size: cover;
  height: 100%;
  width: 750px;
  transform: translateX(750px);
  transition: transform 0.7s ease;
}

.money-tree.visible {
  transform: translateX(0px);
}
</style>
