<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { hackboxHost, hackboxJoinUrl } from "@/lib/hackbox";
import QrCode from "./QrCode.vue";
import Lozenge from "./lozenge/Lozenge.vue";
import LozengeRow from "./lozenge/LozengeRow.vue";

// How to join the audience room: a QR code over a lozenge with the address
// and the room's code. Slides in from the left while `shown`, if the room is up.
const props = defineProps<{
  shown: boolean;
  // What the audience joins to do, as in "Vote at …".
  verb: "vote" | "play";
}>();

const roomCode = computed(() => (state.audience.online ? state.audience.code : null));
const hidden = computed(() => !props.shown || !roomCode.value);
</script>

<template>
  <div class="join-prompt">
    <div class="join-qr" :class="{ hidden }">
      <QrCode v-if="roomCode" :value="hackboxJoinUrl(roomCode)" />
    </div>
    <LozengeRow class="join-lozenge" :class="{ hidden }">
      <Lozenge class="join-shape" glow="right">
        <div class="join-text">
          <div class="subtitle" :class="{ long: hackboxHost.length > 18 }">{{ $t(`graphics.${verb}`, { host: hackboxHost }) }}</div>
          <div class="room-code">{{ roomCode }}</div>
        </div>
      </Lozenge>
    </LozengeRow>
  </div>
</template>

<style scoped>
.join-prompt {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.join-lozenge {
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

.join-shape {
  flex: 1;
}

.join-lozenge.hidden {
  transform: translateX(-1000px);
}

.join-qr {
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

.join-qr.hidden {
  transform: translateX(-1000px);
}

.join-text {
  position: absolute;
  inset: 0;
  font-size: 30px;
  display: flex;
  flex-direction: row;
  justify-content: center;
  gap: 5px;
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
