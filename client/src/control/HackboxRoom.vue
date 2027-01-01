<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useToast } from "@nuxt/ui/composables";
import { state } from "@/state/store";
import { closeAudience, newAudienceRoom, openAudience } from "@/state/actions";
import { hackboxHost, hackboxJoinUrl } from "@/lib/hackbox";
import QrCode from "@/graphics/QrCode.vue";
import ConfirmModal from "./ConfirmModal.vue";

// The Hackbox room the phones join, wherever they're needed: Ask the Audience
// and Fastest Finger share the one room. `intro` says what it's for there.
defineProps<{ intro: string }>();
const { t } = useI18n();
const toast = useToast();
const audience = computed(() => state.audience);
const joinUrl = computed(() => (audience.value.code ? hackboxJoinUrl(audience.value.code) : ""));

async function copy() {
  try {
    await navigator.clipboard.writeText(joinUrl.value);
    toast.add({ title: t("common.copied", { what: t("audience.link") }), description: joinUrl.value, icon: "i-lucide-clipboard-check", duration: 2500 });
  } catch {
    toast.add({ title: t("common.couldntCopy"), description: joinUrl.value, color: "error" });
  }
}

const renewing = ref(false);
const menu = computed(() => [
  [
    { label: t("audience.copyLink"), icon: "i-lucide-copy", onSelect: () => void copy() },
    { label: t("audience.newRoom"), icon: "i-lucide-refresh-cw", onSelect: () => void (renewing.value = true) },
    { label: t("audience.close"), icon: "i-lucide-door-closed", onSelect: () => closeAudience() },
  ],
]);
</script>

<template>
  <div class="rounded-lg border border-default bg-default p-3" data-testid="hackbox-room">
    <div v-if="audience.online && audience.code" class="flex items-center gap-4">
      <QrCode class="size-20 shrink-0 rounded bg-white p-1" :value="joinUrl" />
      <div class="flex-1 min-w-0">
        <p class="text-xs text-muted">{{ t("audience.joinAt", { host: hackboxHost }) }}</p>
        <p class="font-show text-4xl leading-tight tracking-widest text-locked" data-testid="audience-code">{{ audience.code }}</p>
        <p class="text-xs" :class="audience.status === 'online' ? 'text-muted' : 'text-warning'">
          {{ audience.status === "online" ? t("audience.joined", { count: audience.members }) : t("common.status.connecting") }}
        </p>
      </div>
      <UDropdownMenu :items="menu" :content="{ align: 'end' }">
        <UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-ellipsis-vertical" :aria-label="t('audience.more')" data-testid="room-menu" />
      </UDropdownMenu>
    </div>
    <div v-else class="flex items-center justify-between gap-4">
      <p class="text-sm" :class="audience.status === 'error' ? 'text-error' : 'text-muted'">
        {{ audience.status === "error" ? (audience.error ?? t("audience.closedRoom")) : intro }}
      </p>
      <UButton
        class="shrink-0"
        icon="i-lucide-smartphone"
        :loading="audience.online"
        :label="t(audience.online ? 'audience.opening' : 'audience.openRoom')"
        data-testid="open-room"
        @click="openAudience()"
      />
    </div>

    <ConfirmModal
      v-model:open="renewing"
      :title="t('audience.confirmNew')"
      :description="t('audience.confirmNewHint')"
      :label="t('audience.newRoom')"
      icon="i-lucide-refresh-cw"
      color="warning"
      @confirm="newAudienceRoom()"
    />
  </div>
</template>
