<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { endPhoneAFriendEarly, startPhoneAFriendCountdown } from "@/state/actions";
import { TOTAL_TENTHS, usePhoneAFriendClock } from "@/graphics/lifelines/usePhoneAFriendClock";

// Shown until the call is over: ending early or running out of time
// dismisses it (see LifelineControls).
const { t } = useI18n();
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
      <span class="text-[10px] uppercase tracking-wider text-muted">{{ t("lifelines.phoneAFriend.seconds") }}</span>
    </div>
    <div class="flex-1 space-y-2">
      <p class="text-sm font-semibold">{{ t("lifelines.phoneAFriend.title") }}</p>
      <UProgress
        :model-value="phase === 'ready' ? TOTAL_TENTHS : tenthsLeft"
        :max="TOTAL_TENTHS"
        size="sm"
        :color="phase === 'running' ? 'primary' : 'neutral'"
      />
      <p class="text-xs text-muted">
        {{ phase === "ready" ? t("lifelines.phoneAFriend.ready") : t("lifelines.phoneAFriend.running") }}
      </p>
    </div>
    <div>
      <UButton v-if="phase === 'ready'" icon="i-lucide-timer" :label="t('lifelines.phoneAFriend.start')" @click="startPhoneAFriendCountdown()" />
      <UButton
        v-else
        color="error"
        variant="soft"
        icon="i-lucide-phone-off"
        :label="t('lifelines.phoneAFriend.end')"
        @click="endPhoneAFriendEarly()"
      />
    </div>
  </div>
</template>
