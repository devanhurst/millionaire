<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { state, writerNow } from "@/state/store";
import Lozenge from "../lozenge/Lozenge.vue";
import { LOZENGE_FILLS } from "../lozenge/fills";
import { boardLayout, FASTEST_FINGER_TIMING, formatTime, outcome, standings } from "@/lib/fastestFinger";

// The full-screen results: every player's name in seat order. On the reveal
// the correct answers light green with their times, from the bottom up, and
// then the fastest name flashes.
const round = computed(() => state.fastestFinger);
const rows = computed(() => standings(round.value.players, round.value.responses, round.value.question?.order ?? []));
const layout = computed(() => boardLayout(rows.value.length));
const result = computed(() => outcome(rows.value));

const now = ref(writerNow());
const ticker = setInterval(() => (now.value = writerNow()), 50);
const flash = ref(false);
const flasher = setInterval(() => (flash.value = !flash.value), 220);
onUnmounted(() => {
  clearInterval(ticker);
  clearInterval(flasher);
});

const columns = computed(() => {
  const { columns: count, rows: perColumn } = layout.value;
  return Array.from({ length: count }, (_, column) =>
    rows.value.slice(column * perColumn, (column + 1) * perColumn).map((row, index) => ({ row, index })),
  ).filter((column) => column.length);
});

// Every column lights from its bottom row up, side by side.
function lit(index: number, correct: boolean) {
  const startedAt = round.value.sweepStartedAt;
  if (!correct || round.value.phase !== "results" || startedAt === null) return false;
  const fromBottom = layout.value.rows - 1 - index;
  return now.value >= startedAt + fromBottom * FASTEST_FINGER_TIMING.sweepStepMs;
}

const isWinner = (id: string) =>
  round.value.winnerShown && result.value.kind === "winner" && result.value.id === id;

const FILLS = {
  idle: "linear-gradient(#141414, #000 40%)",
  // The same flat green as a correct answer.
  lit: LOZENGE_FILLS.correct,
};
const fillFor = (index: number, correct: boolean, id: string) => {
  // The winner flashes between unlit and lit.
  if (isWinner(id) && flash.value) return FILLS.idle;
  return lit(index, correct) ? FILLS.lit : FILLS.idle;
};

// Fits ten rows into the frame, and narrows the names for more columns.
const pitch = computed(() => Math.min(86, 900 / layout.value.rows));
const lozengeWidth = computed(() => Math.min(1070, 1700 / layout.value.columns - 60));
</script>

<template>
  <div class="board">
    <div class="lines">
      <div v-for="index in layout.rows" :key="index" class="line" :style="{ height: `${pitch}px` }" />
    </div>
    <div class="columns">
      <div
        v-for="(column, columnIndex) in columns"
        :key="columnIndex"
        class="column"
        :style="{ height: `${pitch * layout.rows}px` }"
      >
        <div
          v-for="{ row, index } in column"
          :key="row.id"
          class="slot"
          :style="{ height: `${pitch}px` }"
        >
          <Lozenge
            class="name-lozenge"
            :class="{ lit: lit(index, row.correct) }"
            :fill="fillFor(index, row.correct, row.id)"
            :style="{ width: `${lozengeWidth}px`, height: `${pitch * 0.76}px`, fontSize: `${pitch * 0.42}px` }"
          >
            <div class="name-content">
              <span class="end" />
              <span class="name">{{ row.name }}</span>
              <span class="time">{{ lit(index, row.correct) && row.ms !== null ? formatTime(row.ms) : "" }}</span>
              <span class="end" />
            </div>
          </Lozenge>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board {
  position: absolute;
  inset: 0;
  font-family: "Conduit";
  /* The burst, dimmed as the money tree's background is. */
  background-image:
    linear-gradient(rgb(0 0 0 / 30%), rgb(0 0 0 / 30%)),
    url("../../assets/images/fastest-finger/board-bg.jpg");
  background-size: cover;
  background-position: center;
}

.lines,
.columns {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: center;
}

.lines {
  flex-direction: column;
  align-items: stretch;
}

/* A line runs the width of the frame through each row, as under every lozenge. */
.line {
  background: linear-gradient(#0000 calc(50% - 2.5px), #338cd3 0 calc(50% + 2.5px), #0000 0);
}

/* Every column is as tall as the longest, so its rows sit on the lines. */
.columns {
  align-items: center;
  gap: 60px;
}

.column {
  display: flex;
  flex-direction: column;
}

.slot {
  display: flex;
  align-items: center;
  justify-content: center;
}

.name-content {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 1.1em;
  color: white;
  text-transform: uppercase;
  letter-spacing: 1px;
}

.lit .name-content {
  color: white;
}

/* On the text only: the drawn diamond never cast a shadow. */
.lit .name,
.lit .time {
  filter: drop-shadow(0 0 1px #000) drop-shadow(1px 2px 2px #000c);
}

/* Drawn, not typed: a fallback font's ◆ sits off the line. */
.end {
  flex-shrink: 0;
  width: 0.3em;
  height: 0.3em;
  margin: 0 0.12em;
  position: relative;
  left: 0.12em;
  transform: rotate(45deg);
  background: #8fc3ff;
}

.lit .end {
  background: white;
  box-shadow: 0 0 2px #000;
}

/* Conduit's capitals fill its ascent (0.63em) over a 0.23em descent, so
   centring the line box leaves them 0.115em high: this drops them back. */
.name,
.time {
  line-height: 1;
  position: relative;
  top: 0.115em;
}

.name {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.time {
  font-variant-numeric: tabular-nums;
}
</style>
