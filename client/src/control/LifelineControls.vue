<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { state } from "@/state/store";
import { alternateQuestion, lifelineCommitted, lifelineUsedThisQuestion, openAudience, pingLifeline, setLifelineEnabled, toggleLifeline } from "@/state/actions";
import { availableLifelines, type LifelineInfo } from "./lifelines";
import { openSetup, switchShort, writeQuestion } from "./useGameSetup";
import { lifelinePlayable, lifelinesPlayable } from "./useShowFlow";
import PhoneAFriendControl from "./PhoneAFriendControl.vue";
import AudienceControl from "./AudienceControl.vue";
import HackboxRoom from "./HackboxRoom.vue";
import StackSlot from "./StackSlot.vue";
import { usePhoneAFriendClock } from "@/graphics/lifelines/usePhoneAFriendClock";

// Everything about the lifelines in one place. Each one the show uses keeps
// its spot whether it is in the game or not, so nothing moves under the producer's hand.
const { t } = useI18n();

const SWITCH = "switch-the-question";

function status(lifeline: LifelineInfo) {
  if (!lifeline.inGame) return "out";
  if (lifeline.used) return state.question.lifelinesUsed.some(({ id }) => id === lifeline.id) ? "this question" : "used";
  if (!state.question.question) return "available";
  if (lifeline.kind === SWITCH && live.value && !state.question.switchPhase && !alternateQuestion()) return "no alternate";
  if (lifelinePlayable(lifeline.id)) return "ready";
  const answersMissing = lifeline.kind === "fifty-fifty" && lifelinesPlayable.value && !lifelineUsedThisQuestion("fifty-fifty");
  return answersMissing ? "answers hidden" : "unavailable";
}

// Use is there only while a question is being played, and greyed out while it
// can't be pressed, e.g. once an answer is locked in.
const live = computed(() => !!state.question.question && !state.question.answerRevealed && !state.question.walkedAway);
const usable = (lifeline: LifelineInfo) => live.value && ["ready", "unavailable", "answers hidden"].includes(status(lifeline));

function addAlternate() {
  // With nothing there yet, the panel offers loading a set or writing one.
  if (state.fallbackStack.length) writeQuestion("fallbackStack");
  else openSetup("fallbackStack");
}

// Switch the Question is no use without questions, so joining the game offers
// to load them there and then.
const adding = ref<string | null>(null);
const askingForQuestions = computed({
  get: () => adding.value !== null,
  set: (open) => {
    if (!open) adding.value = null;
  },
});

function add(lifeline: LifelineInfo) {
  if (lifeline.kind === SWITCH && switchShort.value) adding.value = lifeline.id;
  else setLifelineEnabled(lifeline.id, true);
}

function addSwitch() {
  if (adding.value) setLifelineEnabled(adding.value, true);
  adding.value = null;
}

function writeForSwitch() {
  addSwitch();
  writeQuestion("fallbackStack");
}

// The phones need a room to join before the vote, so Ask the Audience offers
// one from the start, where Use will be once a question is up.
const AUDIENCE = "ask-the-audience";
const roomOpen = ref(false);
function showRoom() {
  if (!state.audience.online) openAudience();
  roomOpen.value = true;
}

function detail(lifeline: LifelineInfo) {
  const now = status(lifeline);
  if (lifeline.kind === AUDIENCE && (now === "available" || now === "ready")) {
    const { online, code, status: connection, members } = state.audience;
    if (connection === "error") return { text: t("audience.card.error"), warn: true };
    if (!online) return { text: t("audience.card.closed"), warn: false };
    if (connection !== "online") return { text: t("common.status.connecting"), warn: false };
    return { text: t("audience.card.open", { code, count: members }), warn: false };
  }
  return { text: t(`lifelines.status.${now}`), warn: now === "no alternate" };
}

const menu = (lifeline: LifelineInfo) => [
  ...(lifeline.kind === AUDIENCE ? [[{ label: t("audience.room"), icon: "i-lucide-smartphone", onSelect: () => void (roomOpen.value = true) }]] : []),
  [
    !lifeline.used
      ? { label: t("lifelines.menu.markUsed"), icon: "i-lucide-x", onSelect: () => toggleLifeline(lifeline.id) }
      : { label: t("lifelines.menu.giveBack"), icon: "i-lucide-undo-2", disabled: lifelineCommitted(lifeline.id), onSelect: () => toggleLifeline(lifeline.id) },
    { label: t("lifelines.menu.remove"), icon: "i-lucide-circle-minus", onSelect: () => setLifelineEnabled(lifeline.id, false) },
  ],
];

// The clock's controls go once the call is over, ended early or out of time.
const pafClock = usePhoneAFriendClock();
const showPhoneAFriend = computed(
  () =>
    lifelineUsedThisQuestion("phone-a-friend") &&
    !state.presentation.phoneAFriend.endedEarly &&
    (state.presentation.phoneAFriend.startedAt === null || pafClock.visible.value),
);

const ata = computed(() => state.askTheAudience);
const showAudience = computed(
  () =>
    lifelineUsedThisQuestion("ask-the-audience") ||
    ata.value.roomCodeRevealed ||
    ata.value.graphRevealed ||
    ata.value.voting,
);
</script>

<template>
  <div class="space-y-3">
    <div v-if="availableLifelines.length" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div
        v-for="lifeline in availableLifelines"
        :key="lifeline.id"
        class="flex items-center rounded-lg border transition-colors"
        :class="{
          'border-primary bg-primary/10': status(lifeline) === 'this question',
          'border-warning/50': status(lifeline) === 'no alternate',
          'border-dashed border-default text-muted hover:border-primary hover:text-default': status(lifeline) === 'out',
          'border-default': ['available', 'ready', 'used', 'unavailable', 'answers hidden'].includes(status(lifeline)),
        }"
      >
        <!-- Nothing else is in the card of one that's out, so all of it adds it. -->
        <component
          :is="status(lifeline) === 'out' ? 'button' : 'div'"
          :type="status(lifeline) === 'out' ? 'button' : undefined"
          class="flex flex-1 min-w-0 items-center gap-3 px-3 py-2 text-left"
          :class="{ 'opacity-40': ['used', 'unavailable', 'answers hidden'].includes(status(lifeline)), 'cursor-pointer': status(lifeline) === 'out' }"
          :data-lifeline="lifeline.id"
          :data-status="status(lifeline)"
          @click="status(lifeline) === 'out' && add(lifeline)"
        >
          <span v-if="status(lifeline) === 'out'" class="w-14 flex justify-center"><UIcon name="i-lucide-circle-plus" class="size-6" /></span>
          <img v-else :src="lifeline.used ? lifeline.usedImage : lifeline.image" alt="" class="h-9 w-auto" />
          <span class="flex-1 min-w-0">
            <span class="block text-sm font-semibold truncate" :title="lifeline.label">{{ lifeline.label }}</span>
            <span class="block text-xs truncate" :class="detail(lifeline).warn ? 'text-warning' : 'text-muted'">
              {{ detail(lifeline).text }}
            </span>
          </span>
        </component>
        <UButton
          v-if="usable(lifeline)"
          size="sm"
          :color="status(lifeline) === 'ready' ? 'primary' : 'neutral'"
          :variant="status(lifeline) === 'ready' ? 'solid' : 'soft'"
          :disabled="status(lifeline) !== 'ready'"
          :label="t('lifelines.use')"
          :aria-label="t('lifelines.useNamed', { lifeline: lifeline.label })"
          :data-use="lifeline.id"
          @click="lifeline.play()"
        >
          <template #trailing><UKbd :value="lifeline.shortcut" size="sm" /></template>
        </UButton>
        <UButton
          v-else-if="status(lifeline) === 'no alternate'"
          size="sm"
          color="warning"
          variant="subtle"
          :label="t('lifelines.write')"
          :title="t('lifelines.writeHint')"
          data-testid="add-alternate"
          @click="addAlternate()"
        />
        <UButton
          v-else-if="lifeline.kind === AUDIENCE && status(lifeline) === 'available'"
          size="xs"
          color="neutral"
          variant="outline"
          :label="t(state.audience.online ? 'audience.showRoom' : 'audience.openRoom')"
          data-testid="audience-room"
          @click="showRoom()"
        />
        <div v-if="status(lifeline) !== 'out'" class="flex ml-2 pl-1 pr-1 border-l border-default">
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            icon="i-lucide-bell-ring"
            :disabled="lifeline.used"
            :title="t('lifelines.pingHint')"
            :aria-label="t('lifelines.ping', { lifeline: lifeline.label })"
            :data-ping="lifeline.id"
            @click="pingLifeline(lifeline.id)"
          />
          <UDropdownMenu :items="menu(lifeline)">
            <UButton
              size="sm"
              color="neutral"
              variant="ghost"
              icon="i-lucide-ellipsis-vertical"
              :aria-label="t('lifelines.more', { lifeline: lifeline.label })"
              :data-menu="lifeline.id"
            />
          </UDropdownMenu>
        </div>
      </div>
    </div>

    <PhoneAFriendControl v-if="showPhoneAFriend" />
    <AudienceControl v-if="showAudience" />

    <UModal v-model:open="roomOpen" :title="t('audience.room')" :description="t('audience.roomHint')">
      <template #body><HackboxRoom :intro="t('audience.introVote')" /></template>
    </UModal>

    <UModal v-model:open="askingForQuestions" :title="t('setup.addSwitch')" :description="t('setup.addSwitchHint')">
      <template #body><StackSlot stack="fallbackStack" @write="writeForSwitch()" /></template>
      <template #footer>
        <div class="flex justify-end gap-2 w-full">
          <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="askingForQuestions = false" />
          <UButton
            :color="switchShort ? 'neutral' : 'primary'"
            :variant="switchShort ? 'outline' : 'solid'"
            icon="i-lucide-circle-plus"
            :label="t(switchShort ? 'setup.addAnyway' : 'setup.addToGame')"
            data-testid="add-switch"
            @click="addSwitch()"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
