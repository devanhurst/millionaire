<script setup lang="ts">
import { computed, ref, toRaw } from "vue";
import { OPTION_LETTERS, type FastestFingerQuestion } from "@/types";
import { parseOrderText } from "@/lib/loadCsv";

// The form for one Fastest Finger question. It edits a copy and hands it back
// on save.
const props = defineProps<{ question: FastestFingerQuestion; title: string }>();
const emit = defineEmits<{ save: [question: FastestFingerQuestion]; cancel: [] }>();

const draft = ref<FastestFingerQuestion>(structuredClone(toRaw(props.question)));
const orderText = ref(props.question.order.join(""));
const order = computed(() => parseOrderText(orderText.value));

const problems = computed(() => {
  const found: string[] = [];
  if (!draft.value.text.trim()) found.push("The question needs some text.");
  const blank = OPTION_LETTERS.filter((letter) => !draft.value.answers[letter].trim());
  if (blank.length) found.push(`Answer ${blank.join(", ")} ${blank.length > 1 ? "are" : "is"} empty.`);
  if (!order.value) found.push("The correct order must list A, B, C and D once each, like DBAC.");
  return found;
});

function save() {
  if (problems.value.length || !order.value) return;
  const question = draft.value;
  emit("save", {
    text: question.text.trim(),
    answers: Object.fromEntries(OPTION_LETTERS.map((letter) => [letter, question.answers[letter].trim()])) as FastestFingerQuestion["answers"],
    order: order.value,
    note: question.note.trim(),
  });
}
</script>

<template>
  <UModal :open="true" :title="title" :ui="{ content: 'max-w-2xl' }" @update:open="(open) => !open && emit('cancel')">
    <template #body>
      <form class="space-y-4" data-testid="ff-question-editor" @submit.prevent="save">
        <UFormField label="Question" help="Say what order, and where to start: “starting with the earliest”.">
          <UTextarea v-model="draft.text" :rows="2" autoresize class="w-full" />
        </UFormField>

        <div class="grid grid-cols-2 gap-3">
          <UFormField v-for="letter in OPTION_LETTERS" :key="letter" :label="`Answer ${letter}`">
            <UInput v-model="draft.answers[letter]" class="w-full" />
          </UFormField>
        </div>

        <UFormField label="Correct order" help="The letters, first to last.">
          <UInput v-model="orderText" placeholder="DBAC" class="w-40 font-show text-lg uppercase" />
        </UFormField>
        <ol v-if="order" class="text-sm text-muted list-decimal list-inside">
          <li v-for="letter in order" :key="letter">{{ letter }}: {{ draft.answers[letter] || "…" }}</li>
        </ol>

        <UFormField label="Notes" help="For the host, shown on the control page.">
          <UTextarea v-model="draft.note" :rows="2" autoresize class="w-full" />
        </UFormField>

        <UAlert v-if="problems.length" color="warning" variant="soft" icon="i-lucide-triangle-alert" :description="problems.join(' ')" />

        <div class="flex justify-end gap-2">
          <UButton color="neutral" variant="ghost" label="Cancel" @click="emit('cancel')" />
          <UButton type="submit" icon="i-lucide-check" label="Save" :disabled="problems.length > 0" />
        </div>
      </form>
    </template>
  </UModal>
</template>
