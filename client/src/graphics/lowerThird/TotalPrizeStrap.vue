<script setup lang="ts">
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";

// What the contestant leaves with, once the game ends on a wrong answer or a
// walk-away: a blue band with the title over a dark lozenge, gold dots either
// side of the amount.
defineProps<{ value: string }>();

const FILL = "radial-gradient(ellipse at 50% 50%, #0d1a3c, #050a1c 70%, #02040c)";
</script>

<template>
  <div class="total-prize">
    <div class="band" />
    <div class="title">Total prize money</div>
    <LozengeRow class="row" :line="5">
      <Lozenge class="lozenge" :fill="FILL" :border="5.5">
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

/* Deep blue in the middle, lighter towards the edges, with faint rays. */
.band {
  position: absolute;
  inset: 0;
  background:
    repeating-linear-gradient(
      105deg,
      rgb(255 255 255 / 0%) 0 90px,
      rgb(140 190 255 / 7%) 90px 94px,
      rgb(255 255 255 / 0%) 94px 220px
    ),
    linear-gradient(90deg, #1c4f9a, #0b1f5c 30%, #081648 50%, #0b1f5c 70%, #1c4f9a);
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
