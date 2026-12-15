<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { defineShortcuts } from "@nuxt/ui/composables";
import { startControl, state } from "@/state/store";
import { useRelayHost } from "@/sync/relayHost";
import { useHackboxHost } from "@/sync/hackboxHost";
import { OPTION_LETTERS, type OptionLetter } from "@/types";
import { lockAnswer, newGame, sfx, toggleAnswerVisibility, toggleMoneyTree, unlockAnswer } from "@/state/actions";
import StageCard from "@/control/StageCard.vue";
import FastestFingerCard from "@/control/FastestFingerCard.vue";
import LadderCard from "@/control/LadderCard.vue";
import PreviewCard from "@/control/PreviewCard.vue";
import SoundboardCard from "@/control/SoundboardCard.vue";
import DisplaysPanel from "@/control/DisplaysPanel.vue";
import AudiencePanel from "@/control/AudiencePanel.vue";
import QuestionsPanel from "@/control/QuestionsPanel.vue";
import { LIFELINES } from "@/control/lifelines";
import { answersLockable, lifelinePlayable, nextStep } from "@/control/useShowFlow";
import { runPrimaryCue } from "@/lib/primaryCue";
import { hideCorrect, toggleHideCorrect } from "@/control/useHideCorrect";
import { controlMode } from "@/control/useControlMode";
import { fastestFingerStep } from "@/control/useFastestFingerFlow";
import "@/control/control.css";

const { t } = useI18n();

startControl();
useRelayHost();
useHackboxHost();

// Nuxt UI's dark palette keys off the root element; modals and slideovers are
// teleported to the body, so the class goes on <html>.
onMounted(() => document.documentElement.classList.add("dark"));

const displaysOpen = ref(false);
const questionsOpen = ref(false);
const shortcutsOpen = ref(false);
const newGameOpen = ref(false);

function confirmNewGame() {
  newGame();
  newGameOpen.value = false;
}

const audienceBadge = computed(() => {
  const audience = state.audience;
  if (audience.status === "error") {
    return { color: "error" as const, label: t("audience.badge.error"), icon: "i-lucide-triangle-alert" };
  }
  if (!audience.online) return { color: "neutral" as const, label: t("audience.badge.closed"), icon: "i-lucide-users" };
  if (audience.status === "online") {
    return {
      color: "success" as const,
      label: t("audience.badge.online", { code: audience.code, members: audience.members }),
      icon: "i-lucide-users",
    };
  }
  return { color: "warning" as const, label: t("common.status.connecting"), icon: "i-lucide-loader" };
});

// A round of Fastest Finger under way takes the control page with it, here
// and in every other control tab.
watch(
  () => state.fastestFinger.phase,
  (phase) => {
    if (phase !== "idle") controlMode.value = "fastest-finger";
  },
  { immediate: true },
);
const fastestFinger = computed(() => controlMode.value === "fastest-finger");
const modes = computed(() => [
  { label: t("page.modeGame"), value: "game", icon: "i-lucide-gem" },
  { label: t("page.modeFastestFinger"), value: "fastest-finger", icon: "i-lucide-zap" },
]);

function answerKey(letter: OptionLetter) {
  if (fastestFinger.value || !answersLockable.value) return;
  if (state.question.lockedAnswer === letter) unlockAnswer();
  else if (state.question.answerVisibility[letter]) lockAnswer(letter);
  else toggleAnswerVisibility(letter);
}

const SHORTCUTS = computed(() => [
  { keys: [t("page.space")], label: t("page.shortcut.space") },
  { keys: ["A", "B", "C", "D"], label: t("page.shortcut.answers") },
  ...LIFELINES.map((lifeline) => ({ keys: [lifeline.shortcut], label: t("page.shortcut.play", { lifeline: lifeline.label }) })),
  { keys: ["H"], label: t("page.shortcut.hide") },
  { keys: ["M"], label: t("page.shortcut.moneyTree") },
  { keys: ["X"], label: t("page.shortcut.stop") },
  { keys: ["?"], label: t("page.shortcut.help") },
]);

const menuItems = computed(() => [
  [{ label: t("page.shortcuts"), icon: "i-lucide-keyboard", kbds: ["?"], onSelect: (): void => void (shortcutsOpen.value = true) }],
  [{ label: t("page.newGameMenu"), icon: "i-lucide-rotate-ccw", color: "error" as const, onSelect: (): void => void (newGameOpen.value = true) }],
]);

defineShortcuts({
  " ": (event?: KeyboardEvent) => {
    // Space would otherwise also click whichever button has focus.
    event?.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    runPrimaryCue((fastestFinger.value ? fastestFingerStep : nextStep).value.run);
  },
  ...Object.fromEntries(OPTION_LETTERS.map((letter) => [letter.toLowerCase(), () => answerKey(letter)])),
  ...Object.fromEntries(
    LIFELINES.map((lifeline) => [
      lifeline.shortcut,
      () => !fastestFinger.value && lifelinePlayable(lifeline.id) && lifeline.play(),
    ]),
  ),
  h: () => toggleHideCorrect(),
  m: () => toggleMoneyTree(),
  x: () => sfx({ action: "stop" }),
  "?": () => (shortcutsOpen.value = !shortcutsOpen.value),
});
</script>

<template>
  <UApp :toaster="{ position: 'bottom-right' }">
    <div class="min-h-screen bg-default text-default font-sans">
      <header class="sticky top-0 z-20 border-b border-default bg-default/85 backdrop-blur">
        <div class="mx-auto max-w-[1600px] flex items-center gap-3 px-4 h-14">
          <div class="flex items-center gap-2">
            <UIcon name="i-lucide-gem" class="size-6 text-primary" />
            <span class="font-show text-2xl tracking-wide">Millionaire</span>
            <span class="text-xs uppercase tracking-widest text-muted mt-1">{{ t("page.control") }}</span>
          </div>
          <template v-if="state.game.over">
            <USeparator orientation="vertical" class="h-6 hidden md:block" />
            <UBadge color="error" variant="subtle" icon="i-lucide-flag" :label="t('common.gameOver')" class="hidden md:inline-flex" />
          </template>
          <div class="flex-1" />
          <UPopover>
            <UButton
              :color="audienceBadge.color"
              variant="subtle"
              size="sm"
              :icon="audienceBadge.icon"
              :label="audienceBadge.label"
              data-testid="audience-badge"
            />
            <template #content><AudiencePanel /></template>
          </UPopover>
          <UTooltip
            :text="hideCorrect ? t('page.hideHintOn') : t('page.hideHintOff')"
            :kbds="['H']"
          >
            <UButton
              :color="hideCorrect ? 'primary' : 'neutral'"
              :variant="hideCorrect ? 'soft' : 'ghost'"
              :icon="hideCorrect ? 'i-lucide-eye-off' : 'i-lucide-eye'"
              :label="hideCorrect ? t('page.hidden') : t('page.shown')"
              :aria-pressed="hideCorrect"
              data-testid="hide-correct"
              @click="toggleHideCorrect()"
            />
          </UTooltip>
          <UButton color="neutral" variant="ghost" icon="i-lucide-monitor-play" :label="t('common.displays')" @click="displaysOpen = true" />
          <UButton color="neutral" variant="ghost" icon="i-lucide-list-ordered" :label="t('common.questions')" @click="questionsOpen = true" />
          <UDropdownMenu :items="menuItems">
            <UButton color="neutral" variant="ghost" icon="i-lucide-ellipsis-vertical" :aria-label="t('page.menu')" />
          </UDropdownMenu>
          <UButton
            color="error"
            icon="i-lucide-volume-x"
            :label="t('page.stopSound')"
            :title="t('page.stopSoundHint')"
            @click="sfx({ action: 'stop' })"
          />
        </div>
      </header>

      <main class="mx-auto max-w-[1600px] p-4 grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_420px] items-start">
        <div class="space-y-3 min-w-0">
          <UTabs v-model="controlMode" :items="modes" :content="false" variant="pill" class="w-fit" data-testid="control-mode" />
          <FastestFingerCard v-if="fastestFinger" />
          <StageCard v-else />
        </div>
        <div class="space-y-4">
          <PreviewCard />
          <LadderCard />
          <SoundboardCard />
        </div>
      </main>
    </div>

    <USlideover v-model:open="displaysOpen" :title="t('common.displays')" :ui="{ content: 'max-w-xl' }">
      <template #body><DisplaysPanel /></template>
    </USlideover>

    <USlideover v-model:open="questionsOpen" :title="t('common.questions')" :ui="{ content: 'max-w-3xl' }">
      <template #body><QuestionsPanel /></template>
    </USlideover>

    <UModal v-model:open="shortcutsOpen" :title="t('page.shortcuts')">
      <template #body>
        <ul class="space-y-2">
          <li v-for="shortcut in SHORTCUTS" :key="shortcut.label" class="flex items-center justify-between gap-4">
            <span class="text-sm">{{ shortcut.label }}</span>
            <span class="flex gap-1"><UKbd v-for="key in shortcut.keys" :key="key" :value="key" /></span>
          </li>
        </ul>
      </template>
    </UModal>

    <UModal
      v-model:open="newGameOpen"
      :title="t('page.newGameConfirm')"
      :description="t('page.newGameHint')"
    >
      <template #footer>
        <div class="flex justify-end gap-2 w-full">
          <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="newGameOpen = false" />
          <UButton color="error" icon="i-lucide-rotate-ccw" :label="t('common.newGame')" data-testid="confirm-new-game" @click="confirmNewGame()" />
        </div>
      </template>
    </UModal>
  </UApp>
</template>
