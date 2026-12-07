<script setup lang="ts">
import { state } from "@/state/store";
import { playedLadder } from "@/lib/safetyNets";
import StageScreen from "./StageScreen.vue";
import HostInfo from "./HostInfo.vue";
import FastestFingerHostInfo from "./FastestFingerHostInfo.vue";
</script>

<template>
  <StageScreen preview-hidden>
    <template #info>
      <FastestFingerHostInfo v-if="state.fastestFinger.phase !== 'idle'" />
      <HostInfo
        v-else
        :game-state="state.game"
        :question-state="state.question"
        :question-stack="playedLadder(state)"
      />
    </template>
  </StageScreen>
</template>
