<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { endPhoneAFriendEarly, startPhoneAFriendCountdown } from "@/state/actions";
import { TOTAL_TENTHS, usePhoneAFriendClock } from "@/graphics/lifelines/usePhoneAFriendClock";

// Shown until the call is over: ending early or running out of time
// dismisses it (see LifelineControls).
const { tenthsLeft } = usePhoneAFriendClock();
const phase = computed(() => (state.presentation.phoneAFriend.startedAt === null ? "ready" : "running"));
const secondsLeft = computed(() => Math.ceil(tenthsLeft.value / 10));
</script>

<template>
  <div class="rounded-lg border border-default bg-muted p-4 flex items-center gap-4" data-testid="paf-control">
    <div class="flex flex-col items-center w-16">
      <span class="font-show text-4xl tabular-nums" :class="phase === 'running' ? 'text-primary' : 'text-muted'">
        {{ phase === "ready" ? 30 : secondsLeft }}
      </span>
      <span class="text-[10px] uppercase tracking-wider text-muted">seconds</span>
    </div>
    <div class="flex-1 space-y-2">
      <p class="text-sm font-semibold">Phone-a-Friend</p>
      <UProgress
        :model-value="phase === 'ready' ? TOTAL_TENTHS : tenthsLeft"
        :max="TOTAL_TENTHS"
        size="sm"
        :color="phase === 'running' ? 'primary' : 'neutral'"
      />
      <p class="text-xs text-muted">
        {{ phase === "ready" ? "Get the friend on the line, then start the clock." : "The clock is on screen." }}
      </p>
    </div>
    <div>
      <UButton v-if="phase === 'ready'" icon="i-lucide-timer" label="Start clock" @click="startPhoneAFriendCountdown()" />
      <UButton
        v-else
        color="error"
        variant="soft"
        icon="i-lucide-phone-off"
        label="End early"
        @click="endPhoneAFriendEarly()"
      />
    </div>
  </div>
</template>
