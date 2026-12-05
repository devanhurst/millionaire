<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { isRoomCode, persistentId } from "@/lib/ids";
import { CloseCode, type AudienceView, type Letter } from "@/sync/protocol";
import { openRelaySocket, relayHost, type RelaySocket } from "@/sync/relaySocket";

const VOTES_KEY = "millionaire:ballots";
const LETTERS: Letter[] = ["A", "B", "C", "D"];

const route = useRoute();
const router = useRouter();

const code = computed(() =>
  typeof route.params.code === "string" ? route.params.code.trim().toUpperCase() : "",
);
const codeInput = ref("");
const codeError = ref<string | null>(null);

const connected = ref(false);
const problem = ref<string | null>(null);
const audience = ref<AudienceView | null>(null);
const lastVoteId = ref<string | null>(null);
const ballots = ref<Record<string, Letter>>(JSON.parse(localStorage.getItem(VOTES_KEY) ?? "{}"));

const myVote = computed(() => (audience.value?.voteId ? ballots.value[audience.value.voteId] : undefined));

let relay: RelaySocket | null = null;

function connect(roomCode: string) {
  relay?.close();
  relay = null;
  connected.value = false;
  audience.value = null;
  problem.value = null;
  if (!roomCode || !relayHost) return;

  const socket = openRelaySocket(roomCode, {
    onOpen: () =>
      socket.send({ type: "identify", role: "audience", voterId: persistentId("millionaire:voterId") }),
    onMessage: (message) => {
      if (message.type === "identified") {
        connected.value = true;
        problem.value = null;
      } else if (message.type === "audience") {
        audience.value = message.audience;
        if (message.audience.voteId) lastVoteId.value = message.audience.voteId;
      }
    },
    onClose: (closeCode) => {
      connected.value = false;
      if (closeCode === CloseCode.NoHost || closeCode === CloseCode.Expired) {
        problem.value = `There's no game with the code ${roomCode} right now.`;
      }
    },
  });
  relay = socket;
}

watch(code, connect, { immediate: true });
onUnmounted(() => relay?.close());

function join() {
  const next = codeInput.value.trim().toUpperCase();
  if (!isRoomCode(next)) {
    codeError.value = "Room codes are the four letters shown on screen.";
    return;
  }
  codeError.value = null;
  void router.push(`/${next}`);
}

function vote(letter: Letter) {
  const voteId = audience.value?.voteId;
  if (!voteId || myVote.value || !relay) return;
  relay.send({ type: "vote", voteId, answer: letter });
  const recent = Object.entries(ballots.value).slice(-19);
  ballots.value = { ...Object.fromEntries(recent), [voteId]: letter };
  localStorage.setItem(VOTES_KEY, JSON.stringify(ballots.value));
}
</script>

<template>
  <div class="vote-page">
    <header>Who Wants to Be a Millionaire · Audience</header>
    <main>
      <div v-if="!relayHost" class="box">Audience voting isn't set up for this site.</div>

      <form v-else-if="!code" class="box join" @submit.prevent="join">
        <label for="code">Enter the room code on screen</label>
        <input id="code" v-model="codeInput" maxlength="4" autocomplete="off" autocapitalize="characters" />
        <p v-if="codeError" class="error">{{ codeError }}</p>
        <button type="submit">Join</button>
      </form>

      <template v-else>
        <div v-if="problem" class="box">{{ problem }}</div>
        <div v-else-if="!connected || !audience" class="box">Joining room {{ code }}…</div>
        <template v-else-if="audience.voting && audience.question">
          <div class="box question">{{ audience.question.text }}</div>
          <div v-if="myVote" class="box">Thanks for voting! You chose {{ myVote }}.</div>
          <div v-else class="choices">
            <button v-for="letter in LETTERS" :key="letter" class="choice" @click="vote(letter)">
              <strong>{{ letter }}:</strong> {{ audience.question.answers[letter] }}
            </button>
          </div>
        </template>
        <div v-else-if="lastVoteId" class="box">The Ask the Audience vote has ended.</div>
        <div v-else class="box">Welcome to the audience! Please wait for the question.</div>
      </template>
    </main>
  </div>
</template>

<style scoped>
:global(body) {
  margin: 0;
}

.vote-page {
  min-height: 100vh;
  background: black;
  color: white;
  font-family: system-ui, sans-serif;
}

header {
  background: #faa516;
  color: black;
  padding: 14px 16px;
  font-weight: bold;
}

main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  max-width: 600px;
  margin: 0 auto;
}

.box {
  border: 4px solid #7391ca;
  padding: 16px;
  font-size: 1.15rem;
}

.question {
  font-size: 1.3rem;
}

.choices {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.choice {
  text-align: left;
  padding: 18px 16px;
  font-size: 1.15rem;
  color: white;
  background: black;
  border: 2px solid #7391ca;
  cursor: pointer;
}

.choice:hover,
.choice:active {
  background: #faa516;
  color: black;
}

.join {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.join input {
  font-size: 2rem;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  text-align: center;
  padding: 8px;
}

.error {
  margin: 0;
  color: #ff8a80;
}

.join button {
  font-size: 1.2rem;
  padding: 10px;
  background: #faa516;
  border: none;
}
</style>
