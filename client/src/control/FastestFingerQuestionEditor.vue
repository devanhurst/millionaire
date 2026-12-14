<script setup lang="ts">
import { computed, ref, toRaw } from "vue";
import { useI18n } from "vue-i18n";
import { OPTION_LETTERS, type FastestFingerQuestion } from "@/types";
import { parseOrderText } from "@/lib/loadCsv";

// The form for one Fastest Finger question. It edits a copy and hands it back
// on save.
const { t } = useI18n();
const props = defineProps<{ question: FastestFingerQuestion; title: string }>();
const emit = defineEmits<{ save: [question: FastestFingerQuestion]; cancel: [] }>();

const draft = ref<FastestFingerQuestion>(structuredClone(toRaw(props.question)));
const orderText = ref(props.question.order.join(""));
const order = computed(() => parseOrderText(orderText.value));

const problems = computed(() => {
  const found: string[] = [];
  if (!draft.value.text.trim()) found.push(t("common.needsText"));
  const blank = OPTION_LETTERS.filter((letter) => !draft.value.answers[letter].trim());
  if (blank.length) found.push(t("common.answersEmpty", { letters: blank.join(", ") }, blank.length));
  if (!order.value) found.push(t("common.correctOrderInvalid"));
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
        <UFormField :label="t('common.question')" :help="t('fastestFinger.editor.questionHint') + ' ' + t('editor.questionBreakHint')">
          <UTextarea v-model="draft.text" :rows="2" autoresize class="w-full" />
        </UFormField>

        <div class="grid grid-cols-2 gap-3">
          <UFormField v-for="letter in OPTION_LETTERS" :key="letter" :label="t('common.answerLetter', { letter })">
            <UInput v-model="draft.answers[letter]" class="w-full" />
          </UFormField>
        </div>

        <UFormField :label="t('fastestFinger.editor.correctOrder')" :help="t('fastestFinger.editor.correctOrderHint')">
          <UInput v-model="orderText" placeholder="DBAC" class="w-40 font-show text-lg uppercase" />
        </UFormField>
        <ol v-if="order" class="text-sm text-muted list-decimal list-inside">
          <li v-for="letter in order" :key="letter">{{ letter }}: {{ draft.answers[letter] || "…" }}</li>
        </ol>

        <UFormField :label="t('fastestFinger.editor.notes')" :help="t('fastestFinger.editor.notesHint')">
          <UTextarea v-model="draft.note" :rows="2" autoresize class="w-full" />
        </UFormField>

        <UAlert v-if="problems.length" color="warning" variant="soft" icon="i-lucide-triangle-alert" :description="problems.join(' ')" />

        <div class="flex justify-end gap-2">
          <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="emit('cancel')" />
          <UButton type="submit" icon="i-lucide-check" :label="t('common.save')" :disabled="problems.length > 0" />
        </div>
      </form>
    </template>
  </UModal>
</template>
