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

const ata = computed(() => state.askTheAudience);
const counts = computed(() => tallyVotes(ata.value.votes));
const shares = computed(() => voteShares(counts.value));
const totalVotes = computed(() => Object.keys(ata.value.votes).length);
const percent = (share: number) => `${Math.round(share * 100)}%`;

const manual = reactive<Record<OptionLetter, number>>({ A: 0, B: 0, C: 0, D: 0 });
</script>

<template>
  <section class="panel">
    <h2>Ask the Audience</h2>
    <ol class="steps">
      <li><button disabled>Press Ask the Audience in the Question panel</button></li>
      <li><button @click="startVoting()">Show graph, start timer bed, and start voting</button></li>
      <li><button @click="revealResults()">Stop voting and reveal results</button></li>
      <li><button @click="hideAudienceGraphics()">Hide all</button></li>
      <li><button @click="showAudienceGraph()">Show graph again (optional)</button></li>
    </ol>
    <p v-if="!state.room.online" class="hint">
      Audience voting needs the room online (Room panel). Offline, enter results by hand below.
    </p>
    <p>
      {{ ata.voting ? "Voting open" : "Voting closed" }} · {{ totalVotes }} votes /
      {{ state.room.presence.audience }} in the audience
    </p>
    <table>
      <tbody>
        <tr>
          <th v-for="letter in OPTION_LETTERS" :key="letter">{{ letter }}</th>
        </tr>
        <tr>
          <td v-for="letter in OPTION_LETTERS" :key="letter">
            {{ counts[letter] }} ({{ percent(shares[letter]) }})
          </td>
        </tr>
      </tbody>
    </table>
    <details>
      <summary>Manual results</summary>
      <div class="row">
        <label v-for="letter in OPTION_LETTERS" :key="letter">
          {{ letter }} <input v-model.number="manual[letter]" type="number" min="0" />
        </label>
      </div>
      <button @click="revealResults({ ...manual })">Reveal these results</button>
    </details>
  </section>
</template>

<style scoped>
.steps {
  padding-left: 1.5rem;
  margin: 0;
}

table {
  width: 100%;
  text-align: center;
}

input[type="number"] {
  width: 4.5rem;
}
</style>
