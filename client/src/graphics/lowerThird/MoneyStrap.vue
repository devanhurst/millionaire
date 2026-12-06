<script setup lang="ts">
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";
import { LOZENGE_FILLS } from "../lozenge/fills";

defineProps<{ value: string }>();
</script>

<template>
  <LozengeRow class="money-strap" :line="7">
    <Lozenge class="money-strap--lozenge" :fill="LOZENGE_FILLS.money" :border="5.5">
      <div class="money-strap--text-container">
        <div class="money-strap--diamond">◆</div>
        <div class="money-strap--text">{{ value }}</div>
        <div class="money-strap--diamond">◆</div>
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

.money-strap--diamond {
  color: #f4c584;
  font-size: 30px;
  margin-inline: 40px;
  margin-bottom: 3px;
  text-shadow:
    0px 0px 10px #f4c584,
    0px 0px 10px #f4c584,
    0px 0px 10px #f4c584,
    0px 0px 20px #f4c584,
    0px 0px 20px #f4c584,
    0px 0px 20px #f4c584,
    0px 0px 20px #f4c584,
    0px 0px 30px #f4c584,
    0px 0px 30px #f4c584;
}

.money-strap--text {
  font-family: "Copperplate";
  font-size: 128px;
  letter-spacing: 4px;
  color: #eda850;
  text-shadow:
    0 0 6px rgb(0 0 0 / 55%),
    0 0 14px rgb(243 155 28 / 45%);
}
</style>
