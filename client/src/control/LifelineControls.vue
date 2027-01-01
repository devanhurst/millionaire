<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { enabledLifelines, type LifelineInfo } from "./lifelines";
import { alternateQuestion } from "@/state/actions";
import { lifelinePlayable, lifelineUsedThisQuestion } from "./useShowFlow";
import PhoneAFriendControl from "./PhoneAFriendControl.vue";
import AudienceControl from "./AudienceControl.vue";
import { usePhoneAFriendClock } from "@/graphics/lifelines/usePhoneAFriendClock";

const { t } = useI18n();

function status(lifeline: LifelineInfo) {
  if (lifelineUsedThisQuestion(lifeline.id)) return "this question";
  if (!state.game.lifelines[lifeline.id]) return "used";
  if (lifeline.id === "switch-the-question" && !alternateQuestion()) return "no alternate";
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
    <div class="grid gap-3" :class="enabledLifelines.length > 3 ? 'grid-cols-2' : 'grid-cols-3'">
      <button
        v-for="lifeline in enabledLifelines"
        :key="lifeline.id"
        type="button"
        class="flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors"
        :class="{
          'border-default hover:border-primary hover:bg-elevated': status(lifeline) === 'ready',
          'border-primary bg-primary/10': status(lifeline) === 'this question',
          'border-default opacity-40 cursor-default': ['used', 'unavailable', 'no alternate'].includes(status(lifeline)),
        }"
        :disabled="status(lifeline) !== 'ready'"
        :data-lifeline="lifeline.id"
        @click="lifeline.play()"
      >
        <img
          :src="state.game.lifelines[lifeline.id] ? lifeline.image : lifeline.usedImage"
          alt=""
          class="h-9 w-auto"
        />
        <span class="flex-1 min-w-0">
          <span class="block text-sm font-semibold truncate">{{ lifeline.label }}</span>
          <span class="block text-xs text-muted">
            {{ t(`lifelines.status.${status(lifeline)}`) }}
          </span>
        </span>
        <UKbd v-if="status(lifeline) === 'ready'" :value="lifeline.shortcut" />
      </button>
    </div>

    <PhoneAFriendControl v-if="showPhoneAFriend" />
    <AudienceControl v-if="showAudience" />
  </div>
</template>
