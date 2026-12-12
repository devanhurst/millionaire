<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import { relayHost } from "@/sync/relaySocket";
import { goOffline, goOnline, randomizeHostKey, setHostKey } from "@/state/actions";
import { GRAPHIC_LINKS, HOST_GRAPHIC, MAX_HOST_KEY_LENGTH } from "@/lib/graphicLinks";
import { publicBase } from "@/lib/publicUrl";
import { BACKGROUND_VALUES, backgroundQuery } from "@/lib/viewBackground";
import type { RoomStatus } from "@/types";

const { t } = useI18n();
const toast = useToast();
const room = computed(() => state.room);
const backgroundItems = computed(() =>
  BACKGROUND_VALUES.map((value): { value: string; label: string } => ({ value, label: t(`displays.backgrounds.${value}`) })),
);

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
    toast.add({ title: t("displays.keyChanged"), description: t("displays.keyInvalid", { max: MAX_HOST_KEY_LENGTH }), color: "error" });
  }
}

// A simplified 16:9 window without an address bar, like the preview's.
const openWindow = (slug: string) =>
  window.open(localPath(slug), `millionaire-${slug}`, "popup,width=960,height=540");

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ title: t("common.copied", { what }), description: text, icon: "i-lucide-clipboard-check", duration: 2500 });
  } catch {
    toast.add({ title: t("common.couldntCopy"), description: text, color: "error" });
  }
}

function statusBadge(status: RoomStatus, error: string | null) {
  switch (status) {
    case "online":
      return { color: "success" as const, label: t("common.status.online") };
    case "connecting":
      return { color: "warning" as const, label: t("common.status.connecting") };
    case "error":
      return { color: "error" as const, label: error ?? t("common.status.error") };
    default:
      return { color: "neutral" as const, label: t("common.status.offline") };
  }
}

const roomStatus = computed(() => statusBadge(room.value.status, room.value.error));

const setOnline = (online: boolean) => (online ? goOnline() : goOffline());
</script>

<template>
  <div class="space-y-8">
    <section class="space-y-3">
      <div>
        <h3 class="font-semibold">{{ t("displays.background") }}</h3>
        <p class="text-sm text-muted">
          {{ t("displays.backgroundHint") }}
        </p>
      </div>
      <USelect v-model="background" :items="backgroundItems" class="w-full" data-testid="link-background" />
    </section>

    <section class="space-y-3">
      <div>
        <h3 class="font-semibold">{{ t("displays.local") }}</h3>
        <p class="text-sm text-muted">
          {{ t("displays.localHint") }}
        </p>
      </div>
      <ul class="divide-y divide-default rounded-lg border border-default">
        <li v-for="link in GRAPHIC_LINKS" :key="link.slug" class="flex items-center gap-2 px-3 py-2">
          <span class="flex-1 text-sm">{{ t(`displays.links.${link.slug}`) }}</span>
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-copy"
            :aria-label="t('displays.copyLink')"
            @click="copy(localLink(link.slug), t('displays.copyTarget', { title: t(`displays.links.${link.slug}`) }))"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-external-link"
            :aria-label="t('displays.open')"
            @click="openWindow(link.slug)"
          />
        </li>
      </ul>
    </section>

    <section class="space-y-3">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h3 class="font-semibold">{{ t("displays.remote") }}</h3>
          <p class="text-sm text-muted">{{ t("displays.remoteHint") }}</p>
        </div>
        <USwitch
          v-if="relayHost"
          :model-value="room.online"
          :label="t('common.online')"
          data-testid="room-online"
          @update:model-value="setOnline"
        />
      </div>

      <UAlert
        v-if="!relayHost"
        color="warning"
        variant="soft"
        icon="i-lucide-unplug"
        :title="t('displays.noRelay')"
        :description="t('displays.noRelayHint')"
      />

      <template v-else-if="room.online && room.code">
        <div class="flex items-center gap-2 text-sm text-muted">
          <UBadge :color="roomStatus.color" variant="subtle" :label="roomStatus.label" data-testid="room-status" />
          {{ t("displays.connected", { count: room.presence.displays }) }}
        </div>
        <div class="space-y-2">
          <label class="text-sm font-medium" for="host-key">{{ t("displays.hostKey") }}</label>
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
            <UButton color="neutral" variant="outline" :label="t('common.save')" :disabled="!keyChanged" @click="saveKey" />
            <UButton
              color="neutral"
              variant="outline"
              icon="i-lucide-dices"
              :aria-label="t('displays.randomKey')"
              @click="randomizeHostKey()"
            />
          </div>
          <p class="text-sm text-muted">
            {{ t("displays.hostKeyHint") }}
          </p>
        </div>
        <ul class="divide-y divide-default rounded-lg border border-default">
          <li v-for="link in GRAPHIC_LINKS" :key="link.slug" class="flex items-center gap-2 px-3 py-2">
            <span class="flex-1 text-sm">{{ t(`displays.links.${link.slug}`) }}</span>
            <UBadge v-if="link.slug === HOST_GRAPHIC" color="warning" variant="subtle" size="sm" :label="t('displays.showsAnswer')" />
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-copy"
              :label="t('common.copy')"
              :data-remote-link="link.slug"
              @click="copy(remoteLink(link.slug), t('displays.copyRemoteTarget', { title: t(`displays.links.${link.slug}`) }))"
            />
          </li>
        </ul>
      </template>

      <p v-else class="text-sm text-muted">{{ t("displays.goOnline") }}</p>
    </section>
  </div>
</template>
