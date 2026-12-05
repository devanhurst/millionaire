<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { relayHost } from "@/sync/relaySocket";
import { changeRoomCode, goOffline, goOnline, resetDisplayKey } from "@/state/actions";
import { GRAPHIC_LINKS } from "@/lib/graphicLinks";
import { publicBase, voteUrl } from "@/lib/voteUrl";
import QrCode from "@/graphics/QrCode.vue";

const room = computed(() => state.room);

const remoteLink = (slug: string) =>
  `${publicBase}/view/${slug}?room=${room.value.code}&key=${room.value.displayKey}`;

const copy = (text: string) => navigator.clipboard?.writeText(text);

const statusLabel = computed(() => {
  switch (room.value.status) {
    case "online":
      return `Online · ${room.value.presence.displays} remote displays · ${room.value.presence.audience} in the audience`;
    case "connecting":
      return "Connecting…";
    case "error":
      return room.value.error ?? "Error";
    default:
      return "Offline";
  }
});
</script>

<template>
  <section class="panel">
    <h2>Displays &amp; Room</h2>
    <h3>On this computer</h3>
    <p class="hint">
      These follow this browser's control page directly. Add them to OBS as browser sources at
      1920×1080, or open them in windows.
    </p>
    <ul class="links">
      <li v-for="link in GRAPHIC_LINKS" :key="link.slug">
        <a :href="`/view/${link.slug}`" target="_blank">{{ link.title }}</a>
      </li>
    </ul>

    <h3>Remote displays &amp; audience voting</h3>
    <p v-if="!relayHost" class="hint">
      No relay configured. Set VITE_RELAY_HOST to enable remote displays and audience voting.
    </p>
    <template v-else>
      <div class="row">
        <button v-if="!room.online" class="primary" @click="goOnline()">Go online</button>
        <button v-else @click="goOffline()">Go offline</button>
        <span :class="['status', room.status]">{{ statusLabel }}</span>
      </div>
      <template v-if="room.online && room.code">
        <p>
          Room code <strong class="code">{{ room.code }}</strong>
          · Audience votes at
          <a :href="voteUrl(room.code)" target="_blank">{{ voteUrl(room.code) }}</a>
        </p>
        <QrCode class="room-qr" :value="voteUrl(room.code)" />
        <p class="hint">
          Display links carry a secret key; anyone holding one sees the host screen, answers
          included. Share them only with your crew.
        </p>
        <ul class="links">
          <li v-for="link in GRAPHIC_LINKS" :key="link.slug">
            {{ link.title }}
            <button class="small" @click="copy(remoteLink(link.slug))">Copy link</button>
          </li>
        </ul>
        <div class="row">
          <button @click="resetDisplayKey()">Reset display links</button>
          <button @click="changeRoomCode()">New room code</button>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
.links {
  margin: 0 0 8px;
  padding-left: 1.2rem;
}

.code {
  font-size: 1.4em;
  letter-spacing: 0.1em;
  color: #f39b1c;
}

.room-qr {
  width: 120px;
  height: 120px;
  padding: 6px;
  background: white;
}

.status.online {
  color: #7bd88f;
}

.status.error {
  color: #ff8a80;
}
</style>
