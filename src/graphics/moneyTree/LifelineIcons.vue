<script setup lang="ts">
import { onUnmounted, reactive } from "vue";
import type { Lifeline } from "@/types";
import { onGameEvent } from "@/state/store";

defineProps<{ lifelines: Record<Lifeline, boolean> }>();

const LIFELINES: Lifeline[] = ["fifty-fifty", "phone-a-friend", "ask-the-audience"];

const pinging = reactive<Record<Lifeline, boolean>>({
  "fifty-fifty": false,
  "phone-a-friend": false,
  "ask-the-audience": false,
});

onUnmounted(
  onGameEvent((event) => {
    if (event.type !== "ping-lifeline") return;
    pinging[event.lifeline] = true;
    setTimeout(() => (pinging[event.lifeline] = false), 500);
  }),
);
</script>

<template>
  <div class="lifelines">
    <div v-for="lifeline in LIFELINES" :key="lifeline" class="lifeline">
      <div class="lifeline-icon" :class="[`lifeline-icon--${lifeline}`, { used: !lifelines[lifeline] }]"></div>
      <div
        class="lifeline-icon ping"
        :class="[`lifeline-icon--${lifeline}`, { pinging: pinging[lifeline] }]"
      ></div>
    </div>
  </div>
</template>

<style scoped>
.lifelines {
  display: flex;
  flex-direction: row;
  justify-content: center;
  gap: 30px;
  padding-right: 100px;
}

.lifeline {
  position: relative;
  width: 150px;
  height: 100px;
}

.lifeline-icon {
  position: absolute;
  width: 100%;
  height: 100%;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
}

.lifeline-icon--fifty-fifty {
  background-image: url("../../assets/images/lifelines/fifty-fifty.png");
}

.lifeline-icon--fifty-fifty.ping {
  background-image: url("../../assets/images/lifelines/fifty-fifty-selected.png");
}

.lifeline-icon--fifty-fifty.used {
  background-image: url("../../assets/images/lifelines/fifty-fifty-used.png");
}

.lifeline-icon--phone-a-friend {
  background-image: url("../../assets/images/lifelines/phone-a-friend.png");
}

.lifeline-icon--phone-a-friend.ping {
  background-image: url("../../assets/images/lifelines/phone-a-friend-selected.png");
}

.lifeline-icon--phone-a-friend.used {
  background-image: url("../../assets/images/lifelines/phone-a-friend-used.png");
}

.lifeline-icon--ask-the-audience {
  background-image: url("../../assets/images/lifelines/ask-the-audience.png");
}

.lifeline-icon--ask-the-audience.ping {
  background-image: url("../../assets/images/lifelines/ask-the-audience-selected.png");
}

.lifeline-icon--ask-the-audience.used {
  background-image: url("../../assets/images/lifelines/ask-the-audience-used.png");
}

.lifeline-icon.ping {
  opacity: 0;
  transition:
    opacity 0.5s,
    transform 0.5s;
}

.lifeline-icon.pinging {
  opacity: 1;
  transform: scale(1.2, 1.2);
}
</style>
