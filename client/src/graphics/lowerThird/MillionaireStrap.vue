<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import Lozenge from "../lozenge/Lozenge.vue";
import LozengeRow from "../lozenge/LozengeRow.vue";
import BurstBand from "./BurstBand.vue";

// The top prize won: in place of the money strap, the contestant's name in a
// black lozenge over MILLIONAIRE (or a custom title), on a band of the Fastest
// Finger burst.
const props = defineProps<{ name: string; title?: string }>();
const { t } = useI18n();

// Longer names are shrunk to fit the lozenge.
const fontSize = computed(() => {
  const length = props.name.length;
  if (length >= 30) return 40;
  if (length >= 24) return 50;
  if (length >= 18) return 62;
  return 76;
});

const title = computed(() => props.title?.trim() || t("graphics.millionaire").toUpperCase());

// Like the original show's strap, center the middle "O" under the lozenge by
// widening the spacing across the letters leading into it ("MILLIO").
// Only applied when the title is specifically "MILLIONAIRE".
const centeredTitle = computed(() => {
  if (title.value !== "MILLIONAIRE") return null;
  return {
    left: [..."MILLI"],
    center: "O",
    right: "NAIRE",
  };
});
</script>

<template>
  <BurstBand class="millionaire-strap">
    <LozengeRow class="row" :line="5">
      <Lozenge class="lozenge" :border="5.5">
        <div class="name" :style="{ fontSize: `${fontSize}px` }">{{ name }}</div>
      </Lozenge>
    </LozengeRow>
    <div v-if="centeredTitle" class="title title-centered" :aria-label="title">
      <span class="title-left" aria-hidden="true">
        <span v-for="(char, index) in centeredTitle.left" :key="index">{{ char }}</span>
      </span>
      <span class="title-center" aria-hidden="true">{{ centeredTitle.center }}</span>
      <span class="title-right" aria-hidden="true">{{ centeredTitle.right }}</span>
    </div>
    <div v-else class="title">{{ title }}</div>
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
  filter: drop-shadow(0 3px 0 rgb(0 0 0 / 45%)) drop-shadow(0 4px 7px rgb(0 0 0 / 75%));
}

.title-centered {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  width: fit-content;
  margin-inline: auto;
  letter-spacing: 0;
}

.title-left {
  display: flex;
  justify-content: space-between;
}

/* Adds a trailing space-between gap so the space before "O" matches the gaps within "MILLI". */
.title-left::after {
  content: "";
}

.title-right {
  letter-spacing: 14px;
  margin-left: 14px;
  margin-right: -14px;
  text-align: left;
  white-space: nowrap;
}
</style>
