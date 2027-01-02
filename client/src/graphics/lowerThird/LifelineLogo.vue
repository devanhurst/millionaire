<script setup lang="ts">
import { DOUBLE_DIP } from "./emblemPaths";

// The logo of the lifeline the question is being played under, over the joints
// between the answers from the moment it is played until the question is over.
defineProps<{ lifeline: "switch-the-question" | "double-dip" }>();
</script>

<template>
  <svg class="lifeline-logo" viewBox="0 0 138 114" aria-hidden="true" data-testid="lifeline-logo" :data-lifeline="lifeline">
    <ellipse class="glow" cx="69" cy="57" rx="67" ry="55" fill="none" stroke="#e2f1ff" stroke-width="13" />
    <ellipse cx="69" cy="57" rx="65" ry="53" fill="black" stroke="#e4f1fa" stroke-width="7" />
    <!-- The mark of the lifeline's emblem (see LifelineEmblem), scaled up. -->
    <path
      v-if="lifeline === 'double-dip'"
      :d="DOUBLE_DIP"
      transform="translate(69 57) scale(1.27) translate(-67.5 -40.5)"
      fill="white"
    />
    <g v-else transform="translate(69 55) scale(1.27) translate(-67.5 -40.5)" fill="none" stroke="white" stroke-width="9.5">
      <circle cx="67.5" cy="40.5" r="18.5" />
      <path d="M68.5 44.5 L86.5 63" />
    </g>
  </svg>
</template>

<style scoped>
.lifeline-logo {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 138px;
  height: 114px;
  transform: translate(-50%, -50%);
  overflow: visible;
}

/* Timed from the show: a pulse every two seconds, with a rest between them. The
   first waits for the logo's entrance (see QuestionStrap). */
.glow {
  filter: blur(6px);
  animation: pulse 2s ease-in-out 0.4s infinite backwards;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 0.1;
  }

  30% {
    opacity: 1;
  }

  60% {
    opacity: 0.1;
  }
}
</style>
