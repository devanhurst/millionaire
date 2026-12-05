<script setup lang="ts">
import { computed } from "vue";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import { relayHost } from "@/sync/relaySocket";
import {
  closeAudience,
  goOffline,
  goOnline,
  newAudienceRoom,
  openAudience,
  resetDisplayKeys,
} from "@/state/actions";
import { GRAPHIC_LINKS, HOST_GRAPHIC } from "@/lib/graphicLinks";
import { publicBase } from "@/lib/publicUrl";
import { hackboxJoinUrl } from "@/lib/hackbox";
import type { RoomStatus } from "@/types";
import QrCode from "@/graphics/QrCode.vue";

const toast = useToast();
const room = computed(() => state.room);
const audience = computed(() => state.audience);

const localLink = (slug: string) => `${window.location.origin}/view/${slug}`;
const remoteLink = (slug: string) =>
  `${publicBase}/view/${slug}?room=${room.value.code}&key=${room.value.displayKeys?.[slug] ?? ""}`;

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ title: `Copied ${what}`, description: text, icon: "i-lucide-clipboard-check", duration: 2500 });
  } catch {
    toast.add({ title: "Couldn't copy", description: text, color: "error" });
  }
}

function statusBadge(status: RoomStatus, error: string | null) {
  switch (status) {
    case "online":
      return { color: "success" as const, label: "Online" };
    case "connecting":
      return { color: "warning" as const, label: "Connecting…" };
    case "error":
      return { color: "error" as const, label: error ?? "Error" };
    default:
      return { color: "neutral" as const, label: "Offline" };
  }
}

const roomStatus = computed(() => statusBadge(room.value.status, room.value.error));
const audienceStatus = computed(() => statusBadge(audience.value.status, audience.value.error));

const setOnline = (online: boolean) => (online ? goOnline() : goOffline());
const setAudienceOpen = (open: boolean) => (open ? openAudience() : closeAudience());
</script>

<template>
  <div class="space-y-8">
    <section class="space-y-3">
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
    </section>

    <section class="space-y-3">
      <div>
        <h3 class="font-semibold">On this computer</h3>
        <p class="text-sm text-muted">
          These follow this browser directly. Add them to OBS as 1920×1080 browser sources, or open
          them in windows.
        </p>
      </div>
      <ul class="divide-y divide-default rounded-lg border border-default">
        <li v-for="link in GRAPHIC_LINKS" :key="link.slug" class="flex items-center gap-2 px-3 py-2">
          <span class="flex-1 text-sm">{{ link.title }}</span>
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-copy"
            aria-label="Copy link"
            @click="copy(localLink(link.slug), `the ${link.title} link`)"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-external-link"
            aria-label="Open"
            :to="`/view/${link.slug}`"
            target="_blank"
          />
        </li>
      </ul>
    </section>

    <section class="space-y-3">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h3 class="font-semibold">On other machines</h3>
          <p class="text-sm text-muted">Links that follow this control page from anywhere, through the relay.</p>
        </div>
        <USwitch
          v-if="relayHost"
          :model-value="room.online"
          label="Online"
          data-testid="room-online"
          @update:model-value="setOnline"
        />
      </div>

      <UAlert
        v-if="!relayHost"
        color="warning"
        variant="soft"
        icon="i-lucide-unplug"
        title="No relay configured"
        description="Set VITE_RELAY_HOST to enable displays on other machines."
      />

      <template v-else-if="room.online && room.code">
        <div class="flex items-center gap-2 text-sm text-muted">
          <UBadge :color="roomStatus.color" variant="subtle" :label="roomStatus.label" data-testid="room-status" />
          {{ room.presence.displays }} connected
        </div>
        <UAlert
          color="neutral"
          variant="soft"
          icon="i-lucide-key-round"
          description="Each link has a key of its own and opens only its graphic. Only the host screen shows the correct answer and notes before the reveal, so keep its link to your crew."
        />
        <ul class="divide-y divide-default rounded-lg border border-default">
          <li v-for="link in GRAPHIC_LINKS" :key="link.slug" class="flex items-center gap-2 px-3 py-2">
            <span class="flex-1 text-sm">{{ link.title }}</span>
            <UBadge v-if="link.slug === HOST_GRAPHIC" color="warning" variant="subtle" size="sm" label="Shows the answer" />
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-copy"
              label="Copy"
              :data-remote-link="link.slug"
              @click="copy(remoteLink(link.slug), `the remote ${link.title} link`)"
            />
          </li>
        </ul>
        <UButton color="neutral" variant="outline" icon="i-lucide-key-round" label="Reset display links" @click="resetDisplayKeys()" />
      </template>

      <p v-else class="text-sm text-muted">Go online for links to put graphics on other machines.</p>
    </section>
  </div>
</template>
