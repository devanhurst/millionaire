<script setup lang="ts">
import { computed, onUnmounted, reactive } from "vue";
import { LIFELINE_IDS, type Lifeline } from "@/types";
import { onGameEvent } from "@/state/store";

const props = defineProps<{ lifelines: Record<Lifeline, boolean>; enabled: Record<Lifeline, boolean> }>();

const shown = computed(() => LIFELINE_IDS.filter((lifeline) => props.enabled[lifeline]));

const pinging = reactive<Record<Lifeline, boolean>>({
  "fifty-fifty": false,
  "phone-a-friend": false,
  "ask-the-audience": false,
  "ask-the-host": false,
  "switch-the-question": false,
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
  <TransitionGroup tag="div" name="join" class="lifelines" :class="{ crowded: shown.length > 3, full: shown.length > 4 }">
    <div v-for="lifeline in shown" :key="lifeline" class="lifeline">
      <div class="lifeline-icon" :class="[`lifeline-icon--${lifeline}`, { used: !lifelines[lifeline] }]"></div>
      <div
        class="lifeline-icon ping"
        :class="[`lifeline-icon--${lifeline}`, { pinging: pinging[lifeline] }]"
      ></div>
    </div>
  </TransitionGroup>
</template>

<style scoped>
.lifelines {
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  height: 100px;
  padding-right: 100px;
  --width: 150px;
  --gap: 30px;
}

/* More than three shrink to share the row. */
.lifelines.crowded {
  --width: 124px;
  --gap: 18px;
}

.lifelines.full {
  --width: 104px;
  --gap: 12px;
}

/* A lifeline that joins grows from nothing as the others shrink and move along
   to make room, all at once; one that leaves does the reverse. */
.lifeline {
  position: relative;
  flex-shrink: 0;
  width: var(--width);
  height: 100px;
  margin-inline: calc(var(--gap) / 2);
  transition:
    width 0.6s ease-in-out,
    margin 0.6s ease-in-out,
    transform 0.6s ease-in-out,
    opacity 0.6s ease-in-out;
}

.lifeline.join-enter-from,
.lifeline.join-leave-to {
  width: 0;
  margin-inline: 0;
  opacity: 0;
  transform: scale(0);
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

.lifeline-icon--switch-the-question {
  background-image: url("../../assets/images/lifelines/switch-the-question.svg");
}

.lifeline-icon--switch-the-question.ping {
  background-image: url("../../assets/images/lifelines/switch-the-question-selected.svg");
}

.lifeline-icon--switch-the-question.used {
  background-image: url("../../assets/images/lifelines/switch-the-question-used.svg");
}

.lifeline-icon--ask-the-host {
  background-image: url("../../assets/images/lifelines/ask-the-host.svg");
}

.lifeline-icon--ask-the-host.ping {
  background-image: url("../../assets/images/lifelines/ask-the-host-selected.svg");
}

.lifeline-icon--ask-the-host.used {
  background-image: url("../../assets/images/lifelines/ask-the-host-used.svg");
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
