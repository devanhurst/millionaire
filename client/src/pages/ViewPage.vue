<script setup lang="ts">
import { computed, onBeforeUnmount, ref, type Component } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { startLocalView } from "@/state/store";
import { connectDisplay } from "@/sync/displayConnection";
import { isComposited, resolveBackground } from "@/lib/viewBackground";
import { preloadAssets } from "@/lib/preloadAssets";
import "@/graphics/graphics.css";
import LowerThird from "@/graphics/lowerThird/LowerThird.vue";
import MoneyTree from "@/graphics/moneyTree/MoneyTree.vue";
import PhoneAFriend from "@/graphics/PhoneAFriend.vue";
import AskTheAudience from "@/graphics/AskTheAudience.vue";
import Lights from "@/graphics/lights/Lights.vue";
import StageLights from "@/graphics/stageLights/StageLights.vue";
import HostScreen from "@/graphics/screens/HostScreen.vue";
import PlayerScreen from "@/graphics/screens/PlayerScreen.vue";
import SoundPlayer from "@/graphics/SoundPlayer.vue";

// Bottom to top, as they would be stacked as separate OBS sources. The whole
// show in one source, so it has the sound too.
const PROGRAM: Component[] = [Lights, StageLights, MoneyTree, LowerThird, SoundPlayer];

const GRAPHICS: Record<string, Component[]> = {
  "lower-third": [LowerThird],
  "money-tree": [MoneyTree],
  "phone-a-friend": [PhoneAFriend],
  "ask-the-audience": [AskTheAudience],
  // The lights source is the dimming and the stage lights together.
  lights: [Lights, StageLights],
  "stage-lights": [StageLights],
  "host-screen": [HostScreen],
  "player-screen": [PlayerScreen],
  sound: [SoundPlayer],
  program: PROGRAM,
};

preloadAssets();

const { t } = useI18n();
const route = useRoute();

// The control page's preview frames a view over a stand-in for the camera feed,
// so the lights and the graphics read as they would on air. It plays the
// show's sound too, and the control page's mute button silences it.
const preview = route.query.preview !== undefined;

const layers = computed(() => {
  const graphic = GRAPHICS[route.params.graphic as string] ?? [];
  const withSound = route.query.sound !== undefined && !graphic.includes(SoundPlayer);
  return withSound ? [...graphic, SoundPlayer] : graphic;
});

// The composed program view stands in for the whole studio, so it has the
// studio's backdrop behind its layers. Every graphic on its own stays clear
// for OBS.
const studio = computed(() => route.params.graphic === "program");

// The graphics are laid out in pixels for a 1920×1080 frame, so they render on
// a stage of that size, scaled to fit the window and centred. A window of any
// other shape gets bars rather than graphics that drift out of line.
const STAGE_WIDTH = 1920;
const STAGE_HEIGHT = 1080;
const scale = ref(1);
const fit = () =>
  (scale.value = Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / STAGE_HEIGHT));
fit();
window.addEventListener("resize", fit);
onBeforeUnmount(() => window.removeEventListener("resize", fit));

// Black on its own, so the graphics can be read in a browser tab; clear when
// OBS (or the control page's preview) composites it; or whatever `?bg=` asks,
// for an app that has to chroma key it. Screens fill a monitor, so they are
// black unless asked otherwise. See lib/viewBackground.ts.
const screen = computed(() => ["host-screen", "player-screen"].includes(route.params.graphic as string));
const composited = isComposited() || preview;
const background = computed(() =>
  resolveBackground(route.query.bg, { composited, screen: screen.value }) ?? "transparent",
);

const room = typeof route.query.room === "string" ? route.query.room : null;
const key = typeof route.query.key === "string" ? route.query.key : null;
const remote = room ? connectDisplay(room, route.params.graphic as string, key) : null;
if (!remote) startLocalView();
</script>

<template>
  <div class="view" :style="{ background }">
    <div
      class="stage"
      :class="{ preview, studio }"
      :style="{ width: `${STAGE_WIDTH}px`, height: `${STAGE_HEIGHT}px`, transform: `translate(-50%, -50%) scale(${scale})` }"
      data-testid="stage"
    >
      <component :is="layer" v-for="(layer, index) in layers" :key="index" />
      <div v-if="remote && !remote.everConnected.value" class="connecting">
        {{ remote.problem.value ?? t("view.connectingTo", { room }) }}
      </div>
      <div v-if="!layers.length" class="connecting">{{ t("view.unknown", { graphic: route.params.graphic }) }}</div>
    </div>
  </div>
</template>

<style scoped>
.view {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

/* Clipped, so graphics waiting off the edge don't show in the bars. */
.stage {
  position: absolute;
  top: 50%;
  left: 50%;
  overflow: hidden;
  transform-origin: center;
}

.stage.preview {
  background: radial-gradient(ellipse at 50% 40%, #6b7896 0%, #2b3350 55%, #0b1030 100%);
}

.stage.studio {
  isolation: isolate;
  background: radial-gradient(
    ellipse 68% 72% at 50% 54%,
    #0925ba 0%,
    #051888 28%,
    #020b4a 54%,
    #01031b 78%,
    #000000 100%
  );
}

.stage.studio::before,
.stage.studio::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
}

/* Soft dense starburst rays matching the classic blue studio backdrop */
.stage.studio::before {
  background:
    repeating-conic-gradient(
      from 2deg at 50% 54%,
      rgba(34, 82, 255, 0.14) 0deg 2.5deg,
      transparent 5deg 9.5deg,
      rgba(20, 62, 240, 0.1) 12deg 14.5deg,
      transparent 17deg 23deg
    ),
    repeating-conic-gradient(
      from 7deg at 50% 54%,
      rgba(28, 74, 255, 0.13) 0deg 1.8deg,
      transparent 4deg 7.8deg,
      rgba(40, 92, 255, 0.09) 10deg 12deg,
      transparent 14.5deg 19deg
    );
  mask-image: radial-gradient(
    ellipse 74% 78% at 50% 54%,
    rgba(0, 0, 0, 0.12) 0%,
    #000 22%,
    rgba(0, 0, 0, 0.5) 60%,
    transparent 94%
  );
  -webkit-mask-image: radial-gradient(
    ellipse 74% 78% at 50% 54%,
    rgba(0, 0, 0, 0.12) 0%,
    #000 22%,
    rgba(0, 0, 0, 0.5) 60%,
    transparent 94%
  );
  mix-blend-mode: screen;
  filter: blur(4px);
}

/* Broader uneven rays to break up the repeating pattern */
.stage.studio::after {
  background:
    repeating-conic-gradient(
      from 13deg at 50% 54%,
      rgba(30, 78, 255, 0.14) 0deg 4deg,
      transparent 8deg 21deg,
      rgba(24, 68, 245, 0.11) 26deg 31deg,
      transparent 36deg 47deg
    ),
    repeating-conic-gradient(
      from 41deg at 50% 54%,
      rgba(44, 96, 255, 0.12) 0deg 3deg,
      transparent 7deg 17deg,
      rgba(18, 58, 235, 0.1) 21deg 27deg,
      transparent 32deg 43deg
    );
  mask-image: radial-gradient(
    ellipse 70% 74% at 50% 54%,
    rgba(0, 0, 0, 0.1) 0%,
    #000 20%,
    rgba(0, 0, 0, 0.45) 58%,
    transparent 92%
  );
  -webkit-mask-image: radial-gradient(
    ellipse 70% 74% at 50% 54%,
    rgba(0, 0, 0, 0.1) 0%,
    #000 20%,
    rgba(0, 0, 0, 0.45) 58%,
    transparent 92%
  );
  mix-blend-mode: screen;
  filter: blur(10px);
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
