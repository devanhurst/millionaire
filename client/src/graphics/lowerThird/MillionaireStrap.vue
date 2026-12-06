<script setup lang="ts">
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";
import BurstBand from "./BurstBand.vue";

// The top prize won: in place of the money strap, the contestant's name in a
// black lozenge over MILLIONAIRE, on a band of the Fastest Finger burst.
defineProps<{ name: string }>();
</script>

<template>
  <BurstBand class="millionaire-strap">
    <LozengeRow class="row" :line="5">
      <Lozenge class="lozenge" :border="5.5">
        <div class="name">{{ name }}</div>
      </Lozenge>
    </LozengeRow>
    <div class="title">Millionaire</div>
  </BurstBand>
</template>

<style scoped>
.millionaire-strap {
  padding: 22px 0 14px;
}

.row {
  height: 120px;
  padding: 0 360px;
}

.lozenge {
  flex: 1;
}

.name {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  font-family: "Copperplate";
  font-size: 76px;
  letter-spacing: 5px;
  text-transform: uppercase;
  white-space: nowrap;
  color: #e2b765;
  text-shadow: 0 0 10px rgb(243 155 28 / 35%);
}

.title {
  text-align: center;
  font-family: "Copperplate";
  font-size: 150px;
  line-height: 1.05;
  letter-spacing: 14px;
  text-transform: uppercase;
  color: #ffffff;
  text-shadow:
    0 3px 0 rgb(0 0 0 / 45%),
    0 4px 14px rgb(0 0 0 / 75%);
}
</style>
