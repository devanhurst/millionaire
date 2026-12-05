<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { LIFELINES, type LifelineInfo } from "./lifelines";
import { lifelinePlayable, lifelineUsedThisQuestion } from "./useShowFlow";
import PhoneAFriendControl from "./PhoneAFriendControl.vue";
import AudienceControl from "./AudienceControl.vue";
import { usePhoneAFriendClock } from "@/graphics/lifelines/usePhoneAFriendClock";

function status(lifeline: LifelineInfo) {
  if (lifelineUsedThisQuestion(lifeline.id)) return "this question";
  if (!state.game.lifelines[lifeline.id]) return "used";
  return lifelinePlayable(lifeline.id) ? "ready" : "unavailable";
}

// The clock's controls go once the call is over, ended early or out of time.
const pafClock = usePhoneAFriendClock();
const showPhoneAFriend = computed(
  () =>
    lifelineUsedThisQuestion("phone-a-friend") &&
    (state.presentation.phoneAFriend.startedAt === null || pafClock.visible.value),
);

const ata = computed(() => state.askTheAudience);
const showAudience = computed(
  () =>
    lifelineUsedThisQuestion("ask-the-audience") ||
    ata.value.roomCodeRevealed ||
    ata.value.graphRevealed ||
    ata.value.voting,
);
</script>

<template>
  <div class="space-y-3">
    <div class="grid grid-cols-3 gap-3">
      <button
        v-for="lifeline in LIFELINES"
        :key="lifeline.id"
        type="button"
        class="flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors"
        :class="{
          'border-default hover:border-primary hover:bg-elevated': status(lifeline) === 'ready',
          'border-primary bg-primary/10': status(lifeline) === 'this question',
          'border-default opacity-40 cursor-default': ['used', 'unavailable'].includes(status(lifeline)),
        }"
        :disabled="status(lifeline) !== 'ready'"
        :data-lifeline="lifeline.id"
        @click="lifeline.play()"
      >
        <img
          :src="status(lifeline) === 'ready' || status(lifeline) === 'unavailable' ? lifeline.image : lifeline.usedImage"
          alt=""
          class="h-9 w-auto"
        />
        <span class="flex-1 min-w-0">
          <span class="block text-sm font-semibold truncate">{{ lifeline.label }}</span>
          <span class="block text-xs text-muted">
            {{
              status(lifeline) === "ready"
                ? "Play"
                : status(lifeline) === "this question"
                  ? "In play"
                  : status(lifeline) === "used"
                    ? "Used"
                    : "Not now"
            }}
          </span>
        </span>
        <UKbd v-if="status(lifeline) === 'ready'" :value="lifeline.shortcut" />
      </button>
    </div>

    <PhoneAFriendControl v-if="showPhoneAFriend" />
    <AudienceControl v-if="showAudience" />
  </div>
</template>
