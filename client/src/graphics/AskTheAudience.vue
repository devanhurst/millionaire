<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import AudienceGraph from "./lifelines/AudienceGraph.vue";
import JoinPrompt from "./JoinPrompt.vue";

const ata = computed(() => state.askTheAudience);
</script>

<template>
  <div class="ask-the-audience">
    <JoinPrompt :shown="ata.roomCodeRevealed" verb="Vote" />
    <div class="audience-graph" :class="{ hidden: !ata.graphRevealed }">
      <AudienceGraph :results="ata.results" :results-revealed="ata.resultsRevealed" />
    </div>
  </div>
</template>

<style scoped>
.ask-the-audience {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.audience-graph {
  position: absolute;
  top: 180px;
  right: 350px;
  transition: transform 1.2s ease;
}

.audience-graph.hidden {
  transform: translateX(calc(100% + 400px));
}
</style>
