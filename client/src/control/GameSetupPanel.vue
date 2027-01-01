<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { setupTab } from "./useGameSetup";
import SetupQuestions from "./SetupQuestions.vue";
import SetupSettings from "./SetupSettings.vue";

const { t } = useI18n();
const tabs = computed(() => [
  { label: t("common.questions"), value: "questions", icon: "i-lucide-list-ordered" },
  { label: t("setup.settings"), value: "settings", icon: "i-lucide-sliders-horizontal" },
]);
</script>

<template>
  <div class="space-y-5" data-testid="game-setup">
    <UTabs v-model="setupTab" :items="tabs" :content="false" variant="link" data-testid="setup-tab" />
    <SetupQuestions v-if="setupTab === 'questions'" />
    <SetupSettings v-else />
  </div>
</template>
