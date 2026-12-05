<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import { endPhoneAFriendEarly, startPhoneAFriendCountdown } from "@/state/actions";
import { TOTAL_TENTHS, usePhoneAFriendClock } from "@/graphics/lifelines/usePhoneAFriendClock";

const { visible, tenthsLeft } = usePhoneAFriendClock();
const paf = computed(() => state.presentation.phoneAFriend);

const phase = computed(() => {
  if (paf.value.startedAt === null) return "ready";
  if (paf.value.endedEarly) return "ended";
  return visible.value ? "running" : "done";
});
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
        {{
          phase === "ready"
            ? "Get the friend on the line, then start the clock."
            : phase === "running"
              ? "The clock is on screen."
              : phase === "ended"
                ? "Ended early."
                : "Time's up."
        }}
      </p>
    </div>
    <div class="flex flex-col gap-2">
      <UButton
        v-if="phase !== 'running'"
        icon="i-lucide-timer"
        :label="phase === 'ready' ? 'Start clock' : 'Restart clock'"
        :variant="phase === 'ready' ? 'solid' : 'outline'"
        @click="startPhoneAFriendCountdown()"
      />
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
