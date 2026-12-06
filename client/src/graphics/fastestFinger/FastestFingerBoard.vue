<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { state, writerNow } from "@/state/store";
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
          <div
            class="lozenge"
            :class="{ lit: lit(index, row.correct), winner: isWinner(row.id), flash: isWinner(row.id) && flash }"
            :style="{ width: `${lozengeWidth}px`, height: `${pitch * 0.76}px`, fontSize: `${pitch * 0.42}px` }"
          >
            <div class="fill">
              <span class="end">◆</span>
              <span class="name">{{ row.name }}</span>
              <span class="time">{{ lit(index, row.correct) && row.ms !== null ? formatTime(row.ms) : "" }}</span>
              <span class="end">◆</span>
            </div>
          </div>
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
  background:
    radial-gradient(circle at 50% 52%, #f4f7ff 0%, #9fb4ff66 8%, transparent 34%),
    repeating-conic-gradient(from 0deg at 50% 52%, #b8c8ff22 0deg 2.5deg, transparent 2.5deg 9deg),
    radial-gradient(ellipse at 50% 52%, #3d46b0 0%, #1b2170 45%, #070b33 100%);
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

/* A line runs the width of the frame through each row. */
.line {
  background: linear-gradient(#0000 calc(50% - 1.5px), #6aa8ff 0 calc(50% + 1.5px), #0000 0);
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

/* The outline is the outer shape; the fill sits inside it. */
.lozenge {
  --point: 34px;
  position: relative;
  padding: 3px;
  clip-path: polygon(0 50%, var(--point) 0, calc(100% - var(--point)) 0, 100% 50%, calc(100% - var(--point)) 100%, var(--point) 100%);
  background: linear-gradient(90deg, #b5dcff, #3b8ad8 50%, #b5dcff);
}

.fill {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 calc(var(--point) - 8px);
  clip-path: polygon(0 50%, calc(var(--point) - 2px) 0, calc(100% - var(--point) + 2px) 0, 100% 50%, calc(100% - var(--point) + 2px) 100%, calc(var(--point) - 2px) 100%);
  background: linear-gradient(#141414, #000 40%);
  color: white;
  text-transform: uppercase;
  letter-spacing: 1px;
}

.lit .fill {
  background: linear-gradient(#b4ff9a, #4fe03a 35%, #26b51c);
  color: #f2fff0;
  text-shadow:
    0 0 2px #0b4d07,
    0 0 4px #0b4d07;
}

.winner.flash .fill {
  background: linear-gradient(#ffffff, #e6ffe0 40%, #b4ff9a);
  color: #0b3d07;
  text-shadow: none;
}

.end {
  color: #8fc3ff;
  font-size: 0.5em;
}

.lit .end {
  color: #f2fff0;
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
