<script setup lang="ts">
import { ref } from "vue";
import { sfx, stopConfetti } from "@/state/actions";
import SoundPlayer from "@/graphics/SoundPlayer.vue";

const SOUNDS = [
  { cue: "soundboard:last-night", label: "Pre-intro / Last Night on Millionaire" },
  { cue: "soundboard:intro", label: "Intro" },
  { cue: "soundboard:ambience", label: "Ambience" },
  { cue: "soundboard:explain-the-rules", label: "Explain the Rules" },
  { cue: "soundboard:total-prize-money", label: "Say Goodbye / Total Prize Money" },
  { cue: "soundboard:times-up", label: "Time's Up" },
];

const playHere = ref(localStorage.getItem("millionaire:playHere") === "true");
const setPlayHere = (value: boolean) => {
  playHere.value = value;
  localStorage.setItem("millionaire:playHere", String(value));
};
</script>

<template>
  <section class="panel">
    <h2>Soundboard</h2>
    <div class="row">
      <button class="danger" @click="sfx({ action: 'stop' })">STOP ALL</button>
      <button v-for="sound in SOUNDS" :key="sound.cue" @click="sfx({ action: 'play', cue: sound.cue })">
        {{ sound.label }}
      </button>
    </div>
    <div class="row">
      <button @click="stopConfetti()">Stop confetti</button>
    </div>
    <label>
      <input
        type="checkbox"
        :checked="playHere"
        @change="setPlayHere(($event.target as HTMLInputElement).checked)"
      />
      Also play sounds in this tab
    </label>
    <SoundPlayer v-if="playHere" />
  </section>
</template>
