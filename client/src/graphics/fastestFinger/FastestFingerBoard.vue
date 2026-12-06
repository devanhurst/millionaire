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
    <div class="backdrop" aria-hidden="true">
      <div class="half mirrored" />
      <div class="half" />
    </div>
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
              <span class="end">◆</span>
              <span class="name">{{ row.name }}</span>
              <span class="time">{{ lit(index, row.correct) && row.ms !== null ? formatTime(row.ms) : "" }}</span>
              <span class="end">◆</span>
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
  background: black;
}

/* The money tree's background, which has its burst at its left edge,
   mirrored about that edge so the burst sits in the middle of the frame,
   and zoomed in to fill it. The image's own 10px border strip is cut off
   where the halves meet. */
.backdrop {
  --zoom: 1.35;
  position: absolute;
  inset: 0;
  display: flex;
}

.half {
  flex: 1;
  background-image:
    linear-gradient(rgb(0 0 0 / 30%), rgb(0 0 0 / 30%)),
    url("../../assets/images/money-tree/bg.png");
  background-size:
    100% 100%,
    calc(790px * var(--zoom)) calc(1125px * var(--zoom));
  /* The burst is 565px down the image; that lands on the frame's middle. */
  background-position:
    0 0,
    calc(-10px * var(--zoom)) calc(540px - 565px * var(--zoom));
  background-repeat: no-repeat;
}

.half.mirrored {
  transform: scaleX(-1);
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
  text-shadow:
    0 0 2px #000,
    0 0 3px #000,
    1px 2px 4px #000c;
}

.end {
  color: #8fc3ff;
  font-size: 0.5em;
}

.lit .end {
  color: white;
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
