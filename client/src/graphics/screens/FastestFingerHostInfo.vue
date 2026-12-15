<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { formatTime, outcome, rankedStandings, standings } from "@/lib/fastestFinger";

// The host's panel during Fastest Finger: the correct order to read out, and
// how the round is going.
const round = computed(() => state.fastestFinger);
const question = computed(() => round.value.question);
const rows = computed(() => standings(round.value.players, round.value.responses, question.value?.order ?? []));
const ranked = computed(() => rankedStandings(rows.value));
const answered = computed(() => Object.keys(round.value.responses).length);
const result = computed(() => (round.value.phase === "results" ? outcome(rows.value) : null));
const winner = computed(() => {
  const found = result.value;
  if (found?.kind !== "winner") return null;
  const name = round.value.players.find((player) => player.id === found.id)?.name;
  return name ? { name, time: formatTime(found.ms) } : null;
});
</script>

<template>
  <div class="ff-host">
    <div class="panel title">{{ $t("graphics.fastestFinger") }}</div>
    <div v-if="question" class="order">
      <div v-for="(letter, index) in question.order" :key="letter" class="place" :class="{ revealed: index < round.revealed }">
        <span class="number">{{ index + 1 }}</span>
        <span class="letter">{{ letter }}:</span>
        <span class="answer">{{ question.answers[letter] }}</span>
      </div>
    </div>
    <div class="panel status">
      <template v-if="winner && round.winnerShown">🏆 {{ winner.name }} · {{ winner.time }}</template>
      <template v-else-if="result?.kind === 'tie' && round.winnerShown">{{ $t("graphics.tie") }}</template>
      <template v-else-if="result?.kind === 'nobody' && round.winnerShown">{{ $t("graphics.nobodyRight") }}</template>
      <template v-else-if="round.players.length">{{ $t("graphics.answered", { answered, total: round.players.length }) }}</template>
      <template v-else>{{ round.phase === "rules" ? $t("graphics.explaining") : $t("graphics.noPlayers") }}</template>
    </div>
    <div v-if="round.phase === 'results' && ranked.length" class="panel standings">
      <div v-for="row in ranked" :key="row.id" class="row" :class="{ wrong: !row.correct }">
        <span class="mark">{{ !row.answer ? "–" : row.correct ? "✓" : "✗" }}</span>
        <span class="name">{{ row.name }}</span>
        <span class="time">{{ row.ms !== null ? formatTime(row.ms) : "—" }}</span>
      </div>
    </div>
    <div v-if="question?.note" class="panel note">{{ question.note }}</div>
  </div>
</template>

<style scoped>
.ff-host {
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: white;
  font-size: 1.5em;
}

.panel {
  padding: 10px 14px;
  text-shadow: 0 0 3px black;
}

.title {
  background: #3b8ad8;
  text-align: center;
}

.order {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.place {
  display: flex;
  gap: 12px;
  padding: 8px 14px;
  border: 2px solid #3b8ad8;
  opacity: 0.55;
}

.place.revealed {
  opacity: 1;
  background: #1a7d1a;
  border-color: #3fb950;
}

.number {
  width: 1.2em;
  color: #9fd3ff;
}

.letter {
  color: #f39b1c;
}

.status {
  background: #1b2548;
  text-align: center;
}

.standings {
  background: #1b2548;
  font-size: 0.8em;
}

.row {
  display: flex;
  gap: 12px;
}

.row.wrong {
  opacity: 0.55;
}

.mark {
  width: 1em;
  color: #3fb950;
}

.wrong .mark {
  color: #ff6b6b;
}

.name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.time {
  font-variant-numeric: tabular-nums;
}

.note {
  border: 2px solid grey;
}
</style>
