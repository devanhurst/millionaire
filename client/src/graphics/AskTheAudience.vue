<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { hackboxHost, hackboxJoinUrl } from "@/lib/hackbox";
import QrCode from "./QrCode.vue";
import AudienceGraph from "./lifelines/AudienceGraph.vue";
import Lozenge from "./lozenge/Lozenge.vue";
import LozengeRow from "./lozenge/LozengeRow.vue";

const ata = computed(() => state.askTheAudience);
const roomCode = computed(() => (state.audience.online ? state.audience.code : null));
</script>

<template>
  <div class="ask-the-audience">
    <div class="vote-qr" :class="{ hidden: !ata.roomCodeRevealed || !roomCode }">
      <QrCode v-if="roomCode" :value="hackboxJoinUrl(roomCode)" />
    </div>
    <LozengeRow class="vote-lozenge" :class="{ hidden: !ata.roomCodeRevealed || !roomCode }">
      <Lozenge class="vote-shape" glow="right">
        <div class="vote-text">
          <div class="subtitle" :class="{ long: hackboxHost.length > 18 }">Vote at {{ hackboxHost }}</div>
          <div class="room-code">{{ roomCode }}</div>
        </div>
      </Lozenge>
    </LozengeRow>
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

.vote-lozenge {
  position: absolute;
  font-family: "Conduit";
  text-align: center;
  top: 600px;
  color: white;
  width: 945px;
  height: 88px;
  padding-left: 340px;
  transition: transform 1.2s ease;
}

.vote-shape {
  flex: 1;
}

.vote-lozenge.hidden {
  transform: translateX(-1000px);
}

.vote-qr {
  position: absolute;
  top: 360px;
  left: 528px;
  width: 230px;
  height: 230px;
  padding: 14px;
  background: white;
  border: 5px solid #3b8ad8;
  border-radius: 12px;
  box-shadow:
    0 0 0 3px black,
    0 0 18px #9fd3ff;
  transition: transform 1.2s ease;
}

.vote-qr.hidden {
  transform: translateX(-1000px);
}

.vote-text {
  position: absolute;
  inset: 0;
  font-size: 30px;
  display: flex;
  flex-direction: row;
  justify-content: center;
  gap: 5px;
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

.subtitle {
  display: flex;
  flex-direction: column;
  justify-content: center;
  font-size: 30px;
}

.subtitle.long {
  font-size: 22px;
}

.room-code {
  display: flex;
  flex-direction: column;
  justify-content: center;
  font-size: 60px;
  padding-top: 10px;
  color: #f39b1c;
}





</style>
