<script setup lang="ts">
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";
import Gem from "../lozenge/Gem.vue";
import BurstBand from "./BurstBand.vue";

// What the contestant leaves with, once the game ends on a wrong answer or a
// walk-away: the title on a band of the Fastest Finger burst, over a black
// lozenge, gold gems either side of the amount.
defineProps<{ value: string }>();
</script>

<template>
  <BurstBand class="total-prize">
    <div class="title">Total prize money</div>
    <LozengeRow class="row" :line="5">
      <Lozenge class="lozenge" :border="5.5">
        <div class="content">
          <Gem />
          <div class="amount">{{ value }}</div>
          <Gem />
        </div>
      </Lozenge>
    </LozengeRow>
  </BurstBand>
</template>

<style scoped>
.total-prize {
  padding: 18px 0 26px;
}

.title {
  text-align: center;
  font-family: "Copperplate";
  font-size: 64px;
  line-height: 1;
  letter-spacing: 3px;
  text-transform: uppercase;
  color: #f2f2f2;
  text-shadow: 0 2px 6px rgb(0 0 0 / 70%);
  margin-bottom: 14px;
}

.row {
  height: 150px;
  padding: 0 330px;
}

.lozenge {
  flex: 1;
}

.content {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 90px;
}

.amount {
  font-family: "Copperplate";
  font-size: 112px;
  letter-spacing: 4px;
  color: #eda850;
  text-shadow:
    0 0 6px rgb(0 0 0 / 55%),
    0 0 14px rgb(243 155 28 / 45%);
}
</style>
