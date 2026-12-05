<script setup lang="ts">
import { ref } from "vue";
import { loadQuestionStack, newGame } from "@/state/actions";
import { questionsFromCsv } from "@/lib/loadCsv";
import { allAs, ogiOgas } from "@/lib/questionStacks";

const error = ref<string | null>(null);
const loaded = ref<string | null>(null);

async function loadFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const stack = questionsFromCsv(await file.text());
    loadQuestionStack(stack);
    loaded.value = `${file.name}: ${stack.length} questions`;
    error.value = null;
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    input.value = "";
  }
}

function loadBuiltIn(name: string, stack: typeof allAs) {
  loadQuestionStack(stack);
  loaded.value = name;
  error.value = null;
}

function confirmNewGame() {
  if (confirm("Start a new game? Progress, lifelines and the current question are reset.")) newGame();
}
</script>

<template>
  <section class="panel">
    <h2>Game Loader</h2>
    <p class="hint">
      CSV columns: Level, Value, Safety, Question, Answer A–D, Correct Answer, Fifty-Fifty Answer,
      Question Notes, Answer Notes.
    </p>
    <input type="file" accept=".csv" @change="loadFile" />
    <div class="row">
      <button @click="loadBuiltIn('Sample: all answers C', allAs)">Load sample stack</button>
      <button @click="loadBuiltIn('Sample: Ogi Ogas', ogiOgas)">Load Ogi Ogas stack</button>
    </div>
    <p v-if="loaded">Loaded {{ loaded }}</p>
    <p v-if="error" class="error">{{ error }}</p>
    <button class="danger" @click="confirmNewGame()">New game</button>
  </section>
</template>
