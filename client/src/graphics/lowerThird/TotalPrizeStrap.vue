<script setup lang="ts">
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";
import Gem from "../lozenge/Gem.vue";

// What the contestant leaves with, once the game ends on a wrong answer or a
// walk-away: the title on a band of the Fastest Finger burst, over a black
// lozenge, gold gems either side of the amount.
defineProps<{ value: string }>();
</script>

<template>
  <div class="total-prize">
    <div class="band" />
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
  </div>
</template>

<style scoped>
.total-prize {
  position: relative;
  padding: 18px 0 26px;
}

/* A slice across the middle of the Fastest Finger results burst, scaled to
   the frame's width and dimmed as the board dims it. */
.band {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgb(0 0 0 / 30%), rgb(0 0 0 / 30%)),
    url("../../assets/images/fastest-finger/board-bg.jpg");
  background-size: 100% auto;
  background-position: center;
  border-top: 3px solid #5d8fd0;
  border-bottom: 3px solid #5d8fd0;
}

.title {
  position: relative;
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
