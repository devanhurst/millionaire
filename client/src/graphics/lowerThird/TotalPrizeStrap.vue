<script setup lang="ts">
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";

// What the contestant leaves with, once the game ends on a wrong answer or a
// walk-away: the title on a band of the Fastest Finger burst, over a black
// lozenge, gold dots either side of the amount.
defineProps<{ value: string }>();
</script>

<template>
  <div class="total-prize">
    <div class="band" />
    <div class="title">Total prize money</div>
    <LozengeRow class="row" :line="5">
      <Lozenge class="lozenge" :border="5.5">
        <div class="content">
          <div class="dot" />
          <div class="amount">{{ value }}</div>
          <div class="dot" />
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

.dot {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: radial-gradient(circle at 45% 40%, #fff6d0, #f4c584 35%, #b9822c 75%);
  box-shadow:
    0 0 14px #f4c584,
    0 0 30px #f4c584,
    0 0 50px rgb(244 197 132 / 60%);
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
