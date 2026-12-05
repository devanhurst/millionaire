<script setup lang="ts">
import { computed } from "vue";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import { relayHost } from "@/sync/relaySocket";
import { changeRoomCode, goOffline, goOnline, resetDisplayKey } from "@/state/actions";
import { GRAPHIC_LINKS } from "@/lib/graphicLinks";
import { publicBase, voteUrl } from "@/lib/voteUrl";
import QrCode from "@/graphics/QrCode.vue";

const toast = useToast();
const room = computed(() => state.room);

const localLink = (slug: string) => `${window.location.origin}/view/${slug}`;
const remoteLink = (slug: string) =>
  `${publicBase}/view/${slug}?room=${room.value.code}&key=${room.value.displayKey}`;

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ title: `Copied ${what}`, description: text, icon: "i-lucide-clipboard-check", duration: 2500 });
  } catch {
    toast.add({ title: "Couldn't copy", description: text, color: "error" });
  }
}

const STATUS = computed(() => {
  switch (room.value.status) {
    case "online":
      return { color: "success" as const, label: "Online" };
    case "connecting":
      return { color: "warning" as const, label: "Connecting…" };
    case "error":
      return { color: "error" as const, label: room.value.error ?? "Error" };
    default:
      return { color: "neutral" as const, label: "Offline" };
  }
});

const setOnline = (online: boolean) => (online ? goOnline() : goOffline());
</script>

<template>
  <div class="space-y-8">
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
          <h3 class="font-semibold">Room</h3>
          <p class="text-sm text-muted">For remote displays and audience voting.</p>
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
        description="Set VITE_RELAY_HOST to enable remote displays and audience voting."
      />

      <template v-else-if="room.online && room.code">
        <div class="flex gap-4 items-center rounded-lg border border-default p-4">
          <QrCode class="size-28 shrink-0 rounded bg-white p-1.5" :value="voteUrl(room.code)" />
          <div class="space-y-1 min-w-0">
            <UBadge :color="STATUS.color" variant="subtle" :label="STATUS.label" />
            <p class="font-show text-5xl tracking-widest text-locked" data-testid="room-code">{{ room.code }}</p>
            <p class="text-sm text-muted truncate">
              {{ room.presence.displays }} remote displays · {{ room.presence.audience }} in the audience
            </p>
            <UButton
              size="xs"
              color="neutral"
              variant="link"
              class="px-0"
              icon="i-lucide-copy"
              :label="voteUrl(room.code)"
              @click="copy(voteUrl(room.code), 'the voting link')"
            />
          </div>
        </div>

        <div class="space-y-2">
          <h4 class="text-sm font-semibold">Remote display links</h4>
          <UAlert
            color="warning"
            variant="soft"
            icon="i-lucide-key-round"
            description="Each link carries a secret key. Anyone holding one sees the host screen, answers included, so share them only with your crew."
          />
          <ul class="divide-y divide-default rounded-lg border border-default">
            <li v-for="link in GRAPHIC_LINKS" :key="link.slug" class="flex items-center gap-2 px-3 py-2">
              <span class="flex-1 text-sm">{{ link.title }}</span>
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                icon="i-lucide-copy"
                label="Copy"
                @click="copy(remoteLink(link.slug), `the remote ${link.title} link`)"
              />
            </li>
          </ul>
        </div>

        <div class="flex flex-wrap gap-2">
          <UButton color="neutral" variant="outline" icon="i-lucide-key-round" label="Reset display links" @click="resetDisplayKey()" />
          <UButton color="neutral" variant="outline" icon="i-lucide-refresh-cw" label="New room code" @click="changeRoomCode()" />
        </div>
      </template>

      <p v-else class="text-sm text-muted">
        Go online to get a room code, a voting QR code and links for displays on other machines.
      </p>
    </section>
  </div>
</template>
