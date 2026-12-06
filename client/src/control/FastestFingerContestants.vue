<script setup lang="ts">
import { computed } from "vue";
import { state } from "@/state/store";
import {
  admitContestant,
  admitEveryone,
  removeContestant,
  removeEveryone,
  setAutoAdmit,
} from "@/state/fastestFinger";

// Who plays Fastest Finger. Everyone in the audience room votes in Ask the
// Audience; only contestants get a keypad.
const round = computed(() => state.fastestFinger);
const byId = computed(() => new Map(state.audience.roster.map((member) => [member.id, member])));
const contestants = computed(() =>
  round.value.contestants.map((id) => byId.value.get(id)).filter((member) => !!member),
);
const others = computed(() => state.audience.roster.filter((member) => !round.value.contestants.includes(member.id)));
const onlineContestants = computed(() => contestants.value.filter((member) => member.online).length);
const audienceOpen = computed(() => state.audience.online);
</script>

<template>
  <div class="rounded-lg border border-default p-4 space-y-4" data-testid="ff-contestants">
    <div class="flex items-start justify-between gap-4">
      <div>
        <p class="text-sm font-semibold">Contestants</p>
        <p class="text-xs text-muted">
          {{ onlineContestants }} online of {{ contestants.length }}. The contestants online when the question goes up play the round.
        </p>
      </div>
      <USwitch
        :model-value="round.autoAdmit"
        label="Auto-admit"
        description="Everyone who joins the audience"
        data-testid="ff-auto-admit"
        @update:model-value="setAutoAdmit"
      />
    </div>

    <UAlert
      v-if="!audienceOpen"
      color="neutral"
      variant="soft"
      icon="i-lucide-users"
      description="Open the audience room (the Audience button in the header). Contestants play on their phones."
    />

    <div class="grid gap-4 md:grid-cols-2">
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <p class="text-xs uppercase tracking-wider text-muted">Playing</p>
          <UButton v-if="contestants.length" size="xs" color="neutral" variant="link" label="Remove all" @click="removeEveryone()" />
        </div>
        <p v-if="!contestants.length" class="text-sm text-dimmed">Nobody yet.</p>
        <ul class="space-y-1">
          <li v-for="member in contestants" :key="member.id" class="flex items-center gap-2 text-sm">
            <span class="size-2 rounded-full shrink-0" :class="member.online ? 'bg-correct' : 'bg-elevated'" :title="member.online ? 'Online' : 'Offline'" />
            <span class="flex-1 truncate">{{ member.name }}</span>
            <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-user-minus" aria-label="Remove from Fastest Finger" @click="removeContestant(member.id)" />
          </li>
        </ul>
      </div>
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <p class="text-xs uppercase tracking-wider text-muted">Audience only</p>
          <UButton v-if="others.length" size="xs" color="neutral" variant="link" label="Admit all" @click="admitEveryone()" />
        </div>
        <p v-if="!others.length" class="text-sm text-dimmed">Nobody.</p>
        <ul class="space-y-1">
          <li v-for="member in others" :key="member.id" class="flex items-center gap-2 text-sm">
            <span class="size-2 rounded-full shrink-0" :class="member.online ? 'bg-correct' : 'bg-elevated'" :title="member.online ? 'Online' : 'Offline'" />
            <span class="flex-1 truncate">{{ member.name }}</span>
            <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-user-plus" aria-label="Admit to Fastest Finger" @click="admitContestant(member.id)" />
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
