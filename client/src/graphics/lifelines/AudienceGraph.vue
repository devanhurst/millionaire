<script setup lang="ts">
import { OPTION_LETTERS, type OptionLetter } from "@/types";

const props = defineProps<{ results: Record<OptionLetter, number>; resultsRevealed: boolean }>();

const percent = (letter: OptionLetter) =>
  (props.results[letter] * 100).toLocaleString(undefined, { maximumFractionDigits: 0 });
</script>

<template>
  <div class="statistics">
    <div v-for="letter in OPTION_LETTERS" :key="letter" class="result" :class="{ hidden: !resultsRevealed }">
      <div class="percentage">{{ percent(letter) }}%</div>
      <div class="bar">
        <div class="bar-filled" :style="{ height: `${percent(letter)}%` }"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.statistics {
  height: 500px;
  width: 333px;
  background-image: url("../../assets/images/ask-the-audience/statistics.webp");
  background-repeat: no-repeat;
  background-size: contain;
  box-shadow: inset 0px 0px 10px white;
  display: flex;
  flex-direction: row;
  justify-content: center;
}

.result {
  display: flex;
  flex-direction: column;
  justify-content: end;
  align-items: center;
  height: 100%;
  width: 77px;
}

.result.hidden {
  opacity: 0;
}

.percentage {
  font-family: "Conduit";
  font-size: 40px;
  color: white;
  margin-bottom: 10px;
}

.bar {
  height: 380px;
  width: 50px;
  margin-bottom: 47px;
  display: flex;
  flex-direction: column;
  justify-content: end;
}

.bar-filled {
  height: 100%;
  width: 100%;
  background-image: linear-gradient(#01bffc, #a863d1);
}
</style>
