<script setup lang="ts">
import { startControl } from "@/state/store";
import { useRelayHost } from "@/sync/relayHost";
import QuestionPanel from "@/control/QuestionPanel.vue";
import MoneyTreePanel from "@/control/MoneyTreePanel.vue";
import AskTheAudiencePanel from "@/control/AskTheAudiencePanel.vue";
import PhoneAFriendPanel from "@/control/PhoneAFriendPanel.vue";
import SoundboardPanel from "@/control/SoundboardPanel.vue";
import GameLoaderPanel from "@/control/GameLoaderPanel.vue";
import RoomPanel from "@/control/RoomPanel.vue";
import "@/control/control.css";

startControl();
useRelayHost();
</script>

<template>
  <main class="control">
    <div class="column wide">
      <QuestionPanel />
      <AskTheAudiencePanel />
    </div>
    <div class="column">
      <MoneyTreePanel />
      <PhoneAFriendPanel />
      <SoundboardPanel />
    </div>
    <div class="column">
      <RoomPanel />
      <GameLoaderPanel />
    </div>
  </main>
</template>

<style scoped>
.control {
  display: grid;
  grid-template-columns: minmax(420px, 2fr) minmax(300px, 1fr) minmax(320px, 1.2fr);
  gap: 15px;
  padding: 15px;
  align-items: start;
}

.column {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

@media (max-width: 1100px) {
  .control {
    grid-template-columns: 1fr;
  }
}
</style>
