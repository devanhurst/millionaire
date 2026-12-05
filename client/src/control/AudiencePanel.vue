<script setup lang="ts">
import { computed } from "vue";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import { closeAudience, newAudienceRoom, openAudience } from "@/state/actions";
import { hackboxJoinUrl } from "@/lib/hackbox";
import QrCode from "@/graphics/QrCode.vue";

// The audience's Hackbox room, opened from the header's audience button.
const toast = useToast();
const audience = computed(() => state.audience);

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ title: `Copied ${what}`, description: text, icon: "i-lucide-clipboard-check", duration: 2500 });
  } catch {
    toast.add({ title: "Couldn't copy", description: text, color: "error" });
  }
}

const audienceStatus = computed(() => {
  switch (audience.value.status) {
    case "online":
      return { color: "success" as const, label: "Online" };
    case "connecting":
      return { color: "warning" as const, label: "Connecting…" };
    case "error":
      return { color: "error" as const, label: audience.value.error ?? "Error" };
    default:
      return { color: "neutral" as const, label: "Offline" };
  }
});

const setAudienceOpen = (open: boolean) => (open ? openAudience() : closeAudience());
</script>

<template>
  <section class="space-y-3 w-96 p-4">
    <div class="flex items-start justify-between gap-4">
      <div>
        <h3 class="font-semibold">Audience</h3>
        <p class="text-sm text-muted">
          The audience votes in Ask the Audience on their phones, through a Hackbox room.
        </p>
      </div>
      <USwitch
        :model-value="audience.online"
        label="Open"
        data-testid="audience-open"
        @update:model-value="setAudienceOpen"
      />
    </div>

    <UAlert
      v-if="audience.status === 'error'"
      color="error"
      variant="soft"
      icon="i-lucide-triangle-alert"
      :description="audience.error ?? 'Hackbox closed the room.'"
    />

    <template v-if="audience.online && audience.code">
      <div class="flex gap-4 items-center rounded-lg border border-default p-4">
        <QrCode class="size-28 shrink-0 rounded bg-white p-1.5" :value="hackboxJoinUrl(audience.code)" />
        <div class="space-y-1 min-w-0">
          <UBadge :color="audienceStatus.color" variant="subtle" :label="audienceStatus.label" />
          <p class="font-show text-5xl tracking-widest text-locked" data-testid="audience-code">{{ audience.code }}</p>
          <p class="text-sm text-muted truncate">{{ audience.members }} in the audience</p>
          <UButton
            size="xs"
            color="neutral"
            variant="link"
            class="px-0"
            icon="i-lucide-copy"
            :label="hackboxJoinUrl(audience.code)"
            @click="copy(hackboxJoinUrl(audience.code), 'the audience link')"
          />
        </div>
      </div>
      <UButton color="neutral" variant="outline" icon="i-lucide-refresh-cw" label="New audience room" @click="newAudienceRoom()" />
    </template>

    <p v-else-if="audience.online" class="text-sm text-muted">Opening a Hackbox room…</p>
    <p v-else class="text-sm text-muted">
      Open the audience to get a Hackbox room code and QR code. The room stays open on Hackbox for 24 hours.
    </p>
  </section></template>
