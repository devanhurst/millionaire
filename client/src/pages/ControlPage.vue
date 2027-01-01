<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { defineShortcuts } from "@nuxt/ui/composables";
import { startControl, state } from "@/state/store";
import { useRelayHost } from "@/sync/relayHost";
import { useHackboxHost } from "@/sync/hackboxHost";
import { OPTION_LETTERS, type OptionLetter } from "@/types";
import { lockAnswer, newGame, setContestant, sfx, toggleAnswerVisibility, toggleMoneyTree, unlockAnswer } from "@/state/actions";
import StageCard from "@/control/StageCard.vue";
import FastestFingerCard from "@/control/FastestFingerCard.vue";
import LadderCard from "@/control/LadderCard.vue";
import PreviewCard from "@/control/PreviewCard.vue";
import SoundboardCard from "@/control/SoundboardCard.vue";
import DisplaysPanel from "@/control/DisplaysPanel.vue";
import GameSetupPanel from "@/control/GameSetupPanel.vue";
import ConfirmModal from "@/control/ConfirmModal.vue";
import { openSetup, setupOpen, setupWarning } from "@/control/useGameSetup";
import { availableLifelines } from "@/control/lifelines";
import { MAX_LIFELINES } from "@/lib/lifelines";
import { answersLockable, lifelinePlayable, nextStep } from "@/control/useShowFlow";
import { runPrimaryCue } from "@/lib/primaryCue";
import { toggleHideCorrect } from "@/control/useHideCorrect";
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
const shortcutsOpen = ref(false);
const newGameOpen = ref(false);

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
  ...availableLifelines.value.map((lifeline) => ({ keys: [lifeline.shortcut], label: t("page.shortcut.play", { lifeline: lifeline.label }) })),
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
    Array.from({ length: MAX_LIFELINES }, (_, index) => [
      String(index + 1),
      () => {
        const lifeline = availableLifelines.value[index];
        if (lifeline && !fastestFinger.value && lifelinePlayable(lifeline.id)) lifeline.play();
      },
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
          <UButton color="neutral" variant="ghost" icon="i-lucide-monitor-play" :label="t('common.displays')" @click="displaysOpen = true" />
          <UButton
            :color="setupWarning ? 'warning' : 'neutral'"
            :variant="setupWarning ? 'subtle' : 'ghost'"
            :icon="setupWarning ? 'i-lucide-triangle-alert' : 'i-lucide-settings-2'"
            :label="t('setup.title')"
            :title="setupWarning?.text"
            data-testid="open-setup"
            @click="openSetup(setupWarning?.stack)"
          />
          <UDropdownMenu :items="menuItems">
            <UButton color="neutral" variant="ghost" icon="i-lucide-ellipsis-vertical" :aria-label="t('page.menu')" />
          </UDropdownMenu>
        </div>
      </header>

      <main class="mx-auto max-w-[1600px] p-4 grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_420px] items-start">
        <div class="space-y-3 min-w-0">
          <div class="flex items-center justify-between gap-3">
            <UTabs v-model="controlMode" :items="modes" :content="false" variant="pill" class="w-fit" data-testid="control-mode" />
            <UInput
              class="w-64"
              icon="i-lucide-user-round"
              :placeholder="t('page.contestantPlaceholder')"
              :title="t('page.contestantHint')"
              :model-value="state.game.contestant"
              data-testid="contestant"
              @update:model-value="setContestant(String($event))"
            />
          </div>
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

    <USlideover v-model:open="displaysOpen" :title="t('common.displays')" :ui="{ content: 'sm:max-w-xl' }">
      <template #body><DisplaysPanel /></template>
    </USlideover>

    <USlideover v-model:open="setupOpen" :title="t('setup.title')" :ui="{ content: 'sm:max-w-3xl' }">
      <template #body><GameSetupPanel /></template>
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

    <ConfirmModal
      v-model:open="newGameOpen"
      :title="t('page.newGameConfirm')"
      :description="t('page.newGameHint')"
      :label="t('common.newGame')"
      icon="i-lucide-rotate-ccw"
      @confirm="newGame()"
    />
  </UApp>
</template>
