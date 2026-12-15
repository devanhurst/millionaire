<script setup lang="ts">
import { computed } from "vue";
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";
import BurstBand from "./BurstBand.vue";

// The top prize won: in place of the money strap, the contestant's name in a
// black lozenge over MILLIONAIRE, on a band of the Fastest Finger burst.
const props = defineProps<{ name: string }>();

// Longer names are shrunk to fit the lozenge.
const fontSize = computed(() => {
  const length = props.name.length;
  if (length >= 30) return 40;
  if (length >= 24) return 50;
  if (length >= 18) return 62;
  return 76;
});
</script>

<template>
  <BurstBand class="millionaire-strap">
    <LozengeRow class="row" :line="5">
      <Lozenge class="lozenge" :border="5.5">
        <div class="name" :style="{ fontSize: `${fontSize}px` }">{{ name }}</div>
      </Lozenge>
    </LozengeRow>
    <div class="title">{{ $t("graphics.millionaire") }}</div>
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
  letter-spacing: 5px;
  text-transform: uppercase;
  white-space: nowrap;
  color: #e2b765;
}

.title {
  text-align: center;
  font-family: "Copperplate";
  font-size: 150px;
  line-height: 1.05;
  letter-spacing: 14px;
  text-transform: uppercase;
  color: #ffffff;
  filter: drop-shadow(0 3px 0 rgb(0 0 0 / 45%)) drop-shadow(0 4px 14px rgb(0 0 0 / 75%));
}
</style>
