<script setup lang="ts">
import { computed, type Component } from "vue";
import { useRoute } from "vue-router";
import { startLocalView } from "@/state/store";
import { connectDisplay } from "@/sync/displayConnection";
import "@/graphics/graphics.css";
import LowerThird from "@/graphics/lowerThird/LowerThird.vue";
import MoneyTree from "@/graphics/moneyTree/MoneyTree.vue";
import PhoneAFriend from "@/graphics/PhoneAFriend.vue";
import AskTheAudience from "@/graphics/AskTheAudience.vue";
import Lights from "@/graphics/lights/Lights.vue";
import HostScreen from "@/graphics/screens/HostScreen.vue";
import PlayerScreen from "@/graphics/screens/PlayerScreen.vue";
import SoundPlayer from "@/graphics/SoundPlayer.vue";

// Bottom to top, as they would be stacked as separate OBS sources.
const PROGRAM: Component[] = [Lights, MoneyTree, LowerThird];

const GRAPHICS: Record<string, Component[]> = {
  "lower-third": [LowerThird],
  "money-tree": [MoneyTree],
  "phone-a-friend": [PhoneAFriend],
  "ask-the-audience": [AskTheAudience],
  lights: [Lights],
  "host-screen": [HostScreen],
  "player-screen": [PlayerScreen],
  sound: [SoundPlayer],
  program: PROGRAM,
};

const route = useRoute();
const layers = computed(() => {
  const graphic = GRAPHICS[route.params.graphic as string] ?? [];
  const withSound = route.query.sound !== undefined && !graphic.includes(SoundPlayer);
  return withSound ? [...graphic, SoundPlayer] : graphic;
});

// The control page's preview frames a view over a stand-in for the camera feed,
// so the lights and the graphics read as they would on air.
const preview = route.query.preview !== undefined;

const room = typeof route.query.room === "string" ? route.query.room : null;
const key = typeof route.query.key === "string" ? route.query.key : null;
const remote = room && key ? connectDisplay(room, key) : null;
if (!remote) startLocalView();
</script>

<template>
  <div class="view" :class="{ preview }">
    <component :is="layer" v-for="(layer, index) in layers" :key="index" />
    <div v-if="remote && !remote.everConnected.value" class="connecting">
      {{ remote.problem.value ?? `Connecting to room ${room}…` }}
    </div>
    <div v-if="!layers.length" class="connecting">Unknown graphic “{{ route.params.graphic }}”.</div>
  </div>
</template>

<style scoped>
.view {
  position: relative;
  width: 100vw;
  height: 100vh;
}

.view.preview {
  background: radial-gradient(ellipse at 50% 40%, #6b7896 0%, #2b3350 55%, #0b1030 100%);
}

.connecting {
  position: absolute;
  left: 20px;
  bottom: 20px;
  padding: 8px 12px;
  font: 18px system-ui, sans-serif;
  color: white;
  background: #000a;
  border-radius: 4px;
}
</style>
