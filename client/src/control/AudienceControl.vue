<script setup lang="ts">
import { computed, reactive } from "vue";
import { state } from "@/state/store";
import { OPTION_LETTERS, type OptionLetter } from "@/types";
import {
  hideAudienceGraphics,
  revealResults,
  showAudienceGraph,
  startVoting,
  tallyVotes,
  voteShares,
} from "@/state/actions";
import { hackboxHost } from "@/lib/hackbox";

const ata = computed(() => state.askTheAudience);
const counts = computed(() => tallyVotes(ata.value.votes));
const liveShares = computed(() => voteShares(counts.value));
const audienceReady = computed(() => state.audience.online && state.audience.status === "online");
const totalVotes = computed(() => Object.keys(ata.value.votes).length);

const phase = computed(() => {
  if (ata.value.voting) return "voting";
  if (ata.value.resultsRevealed) return ata.value.graphRevealed ? "revealed" : "hidden";
  return "ready";
});

const shares = computed(() => (ata.value.resultsRevealed ? ata.value.results : liveShares.value));
const percent = (letter: OptionLetter) => Math.round(shares.value[letter] * 100);
const leader = computed(() =>
  OPTION_LETTERS.reduce((best, letter) => (shares.value[letter] > shares.value[best] ? letter : best), "A"),
);

const manual = reactive<Record<OptionLetter, number>>({ A: 0, B: 0, C: 0, D: 0 });
</script>

<template>
  <div class="rounded-lg border border-default bg-muted p-4 space-y-4" data-testid="ata-control">
    <div class="flex items-center justify-between gap-3">
      <div>
        <p class="text-sm font-semibold">Ask the Audience</p>
        <p class="text-xs text-muted">
          <template v-if="phase === 'ready'">
            <template v-if="audienceReady">
              Room {{ state.audience.code }} is on screen: the audience joins at {{ hackboxHost }}.
            </template>
            <template v-else>The audience room isn't open, so enter the results by hand.</template>
          </template>
          <template v-else-if="phase === 'voting'">
            Voting is open: {{ totalVotes }} of {{ state.audience.members }} have voted.
          </template>
          <template v-else-if="phase === 'revealed'">The results are on screen.</template>
          <template v-else>The graph is hidden.</template>
        </p>
      </div>
      <div class="flex items-center gap-2">
        <UPopover v-if="phase === 'ready' || phase === 'voting'">
          <UButton color="neutral" variant="ghost" icon="i-lucide-pencil" label="Enter results" />
          <template #content>
            <div class="p-4 space-y-3 w-72">
              <p class="text-sm font-semibold">Results by hand</p>
              <p class="text-xs text-muted">Counts or percentages; they are scaled to 100%.</p>
              <div class="grid grid-cols-4 gap-2">
                <UFormField v-for="letter in OPTION_LETTERS" :key="letter" :label="letter">
                  <UInputNumber v-model="manual[letter]" :min="0" orientation="vertical" size="sm" />
                </UFormField>
              </div>
              <UButton block icon="i-lucide-chart-column" label="Reveal these" @click="revealResults({ ...manual })" />
            </div>
          </template>
        </UPopover>
        <UButton
          v-if="phase === 'ready'"
          icon="i-lucide-vote"
          label="Open voting"
          :disabled="!audienceReady"
          @click="startVoting()"
        />
        <UButton
          v-else-if="phase === 'voting'"
          icon="i-lucide-chart-column"
          label="Close & reveal"
          @click="revealResults()"
        />
        <UButton
          v-else-if="phase === 'revealed'"
          color="neutral"
          variant="outline"
          icon="i-lucide-eye-off"
          label="Hide graph"
          @click="hideAudienceGraphics()"
        />
        <UButton
          v-else
          color="neutral"
          variant="outline"
          icon="i-lucide-eye"
          label="Show again"
          @click="showAudienceGraph()"
        />
      </div>
    </div>

    <div v-if="phase !== 'ready'" class="grid grid-cols-4 gap-3 h-32 items-end">
      <div v-for="letter in OPTION_LETTERS" :key="letter" class="flex flex-col items-center gap-1 h-full justify-end">
        <span class="text-sm tabular-nums" :class="letter === leader && totalVotes + percent(letter) > 0 ? 'text-highlighted font-semibold' : 'text-muted'">
          {{ percent(letter) }}%
          <span v-if="phase === 'voting'" class="text-xs text-dimmed">({{ counts[letter] }})</span>
        </span>
        <div class="relative w-full max-w-12 rounded-t bg-elevated flex-1 overflow-hidden">
          <div
            class="absolute inset-x-0 bottom-0 transition-[height] duration-500"
            :style="{ height: `${percent(letter)}%`, backgroundImage: 'linear-gradient(#01bffc, #a863d1)' }"
            :data-bar="letter"
          />
        </div>
        <span class="font-show text-lg text-locked">{{ letter }}</span>
      </div>
    </div>
  </div>
</template>
