<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { TOTAL_TENTHS } from "./usePhoneAFriendClock";

const props = defineProps<{ tenthsLeft: number }>();

const timeString = computed(() => Math.max(0, Math.ceil(props.tenthsLeft / 10)) || "");
const timerRing = ref<HTMLCanvasElement | null>(null);

function drawTimerRing() {
  const context = timerRing.value?.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, 350, 350);
  if (props.tenthsLeft === 0) return;

  context.lineWidth = 15;
  context.strokeStyle = "orange";
  context.shadowBlur = 30;
  context.shadowColor = "orange";

  const fractionElapsed = (TOTAL_TENTHS - props.tenthsLeft || 0.01) / TOTAL_TENTHS;
  context.beginPath();
  context.arc(175, 175, 144, 0, 2 * Math.PI * fractionElapsed, true);
  context.stroke();
}

onMounted(drawTimerRing);
watch(() => props.tenthsLeft, drawTimerRing);
</script>

<template>
  <div class="clock-face">
    <div class="clock">
      <canvas ref="timerRing" class="timer-ring" width="350" height="350"></canvas>
      <div class="time">{{ timeString }}</div>
    </div>
  </div>
</template>

<style scoped>
.clock-face {
  position: relative;
  width: 320px;
  height: 320px;
  background-color: black;
  border-radius: 300px;
  box-shadow:
    0px 0px 10px black,
    0px 0px 10px black,
    0px 0px 10px black,
    0px 0px 10px black,
    0px 0px 10px black,
    0px 0px 10px black;
}

.clock {
  position: absolute;
  top: -15px;
  left: -15px;
  width: 350px;
  height: 350px;
  background-image: url("../../assets/images/phone-a-friend/clock.webp");
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
}

.time {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 180px;
  font-family: "Copperplate";
  color: white;
  filter: drop-shadow(0 0 10px black) drop-shadow(0 0 20px black);
}

.timer-ring {
  transform: rotate(-0.25turn);
}
</style>
