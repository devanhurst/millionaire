<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import { relayHost } from "@/sync/relaySocket";
import { goOffline, goOnline, randomizeHostKey, setHostKey } from "@/state/actions";
import { GRAPHIC_LINKS, HOST_GRAPHIC, MAX_HOST_KEY_LENGTH } from "@/lib/graphicLinks";
import { publicBase } from "@/lib/publicUrl";
import { BACKGROUND_OPTIONS, backgroundQuery } from "@/lib/viewBackground";
import type { RoomStatus } from "@/types";

const toast = useToast();
const room = computed(() => state.room);

// The background every link asks for: a setting of this browser, so links
// copied later match the ones copied before.
const BACKGROUND_KEY = "millionaire:control:link-background";
const background = ref(localStorage.getItem(BACKGROUND_KEY) ?? "auto");
watch(background, (value) => localStorage.setItem(BACKGROUND_KEY, value));

const localPath = (slug: string) => `/view/${slug}${backgroundQuery(background.value, true)}`;
const localLink = (slug: string) => `${window.location.origin}${localPath(slug)}`;
// Only the host screen's link carries the key; every other link is public.
const remoteLink = (slug: string) =>
  `${publicBase}/view/${slug}?room=${room.value.code}` +
  (slug === HOST_GRAPHIC ? `&key=${encodeURIComponent(room.value.hostKey ?? "")}` : "") +
  backgroundQuery(background.value, false);

// The key being typed; it only takes effect once it is saved.
const keyDraft = ref(room.value.hostKey ?? "");
watch(() => room.value.hostKey, (key) => (keyDraft.value = key ?? ""));
const keyChanged = computed(() => keyDraft.value.trim() !== (room.value.hostKey ?? ""));
function saveKey() {
  if (!keyChanged.value) return;
  if (!setHostKey(keyDraft.value)) {
    keyDraft.value = room.value.hostKey ?? "";
    toast.add({ title: "Key not changed", description: `Use 1–${MAX_HOST_KEY_LENGTH} characters.`, color: "error" });
  }
}

// A simplified 16:9 window without an address bar, like the preview's.
const openWindow = (slug: string) =>
  window.open(localPath(slug), `millionaire-${slug}`, "popup,width=960,height=540");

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

const setOnline = (online: boolean) => (online ? goOnline() : goOffline());
</script>

<template>
  <div class="space-y-8">
    <section class="space-y-3">
      <div>
        <h3 class="font-semibold">Background</h3>
        <p class="text-sm text-muted">
          What every link below shows behind the graphics. Automatic is clear in OBS, for compositing, and
          black in any other window. If your software can't use transparency, pick a colour to key out.
        </p>
      </div>
      <USelect v-model="background" :items="BACKGROUND_OPTIONS" class="w-full" data-testid="link-background" />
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
            @click="openWindow(link.slug)"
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
        <div class="space-y-2">
          <label class="text-sm font-medium" for="host-key">Host screen key</label>
          <div class="flex gap-2">
            <UInput
              id="host-key"
              v-model="keyDraft"
              class="flex-1"
              :maxlength="MAX_HOST_KEY_LENGTH"
              autocomplete="off"
              data-testid="host-key"
              @keydown.enter="saveKey"
              @blur="saveKey"
            />
            <UButton color="neutral" variant="outline" label="Save" :disabled="!keyChanged" @click="saveKey" />
            <UButton
              color="neutral"
              variant="outline"
              icon="i-lucide-dices"
              aria-label="Random key"
              @click="randomizeHostKey()"
            />
          </div>
          <p class="text-sm text-muted">
            Only the host screen shows the correct answer and notes before the reveal, so it alone needs
            this key. Every other link is public. Pick something easy to share; changing it disconnects
            host screens using the old one.
          </p>
        </div>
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
      </template>

      <p v-else class="text-sm text-muted">Go online for links to put graphics on other machines.</p>
    </section>
  </div>
</template>
