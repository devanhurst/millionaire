import { withFormatSafetyNets } from "@/lib/rounds";
import { reactive, ref, toRaw } from "vue";
import type { GameEvent, GameSnapshot, Question } from "@/types";
import { lifelinesFromKinds } from "@/lib/lifelines";
import { isSampleName } from "@/lib/questionStacks";
import { saveStack } from "@/lib/savedStacks";
import { defaultSnapshot } from "./defaults";
import { listenLocal, postLocal } from "@/sync/localBus";

const STORAGE_KEY = "millionaire:state";

export const state = reactive<GameSnapshot>(defaultSnapshot());

// How far this tab's clock runs ahead of the clock that wrote the snapshot.
// Timestamps in the snapshot are shifted by it, so a remote display runs the
// Phone-a-Friend clock in step with the control page.
export const clockOffset = ref(0);

export function writerNow(): number {
  return Date.now() - clockOffset.value;
}

type Role = "control" | "view";
let role: Role | null = null;

const changeListeners = new Set<() => void>();
const eventListeners = new Set<(event: GameEvent) => void>();

export function onStateChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

export function onGameEvent(listener: (event: GameEvent) => void): () => void {
  eventListeners.add(listener);
  return () => eventListeners.delete(listener);
}

export function snapshot(): GameSnapshot {
  return structuredClone(toRaw(state));
}

function notifyChange() {
  changeListeners.forEach((listener) => listener());
}

export function dispatchEvent(event: GameEvent) {
  eventListeners.forEach((listener) => listener(event));
}

// Views take whatever arrives last: a control page that lost its storage
// restarts its revisions, and the views must follow it anyway. Control tabs
// are peers and resolve concurrent writes last-writer-wins on `rev`.
export function applySnapshot(incoming: GameSnapshot, sentAt: number) {
  if (role === "control" && incoming.rev <= state.rev) return;
  clockOffset.value = role === "control" ? 0 : Date.now() - sentAt;
  Object.assign(state, incoming);
  notifyChange();
}

let publishQueued = false;

function publish() {
  if (publishQueued) return;
  publishQueued = true;
  queueMicrotask(() => {
    publishQueued = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Storage is full, perhaps of saved stacks. The displays must still follow.
      console.warn("The game couldn't be saved in this browser", e);
    }
    postLocal({ t: "state", state: snapshot(), sentAt: Date.now() });
    notifyChange();
  });
}

export function mutate(change: (draft: GameSnapshot) => void) {
  if (role !== "control") throw new Error("Only a control page may change game state");
  change(state);
  state.rev = Math.max(Date.now(), state.rev + 1);
  publish();
}

export function emit(event: GameEvent) {
  dispatchEvent(event);
  postLocal({ t: "event", event });
}

// A game saved by an older version can lack fields added since, so each
// section is filled in from the defaults.
export function withDefaults(saved: Partial<GameSnapshot>): GameSnapshot {
  const defaults = defaultSnapshot();
  const section = <K extends keyof GameSnapshot>(key: K) =>
    ({ ...(defaults[key] as object), ...(saved[key] as object) }) as GameSnapshot[K];
  return {
    ...defaults,
    ...saved,
    // Saved before the safety nets were fixed by the format, it may have its own.
    questionStack: withFormatSafetyNets(saved.questionStack ?? defaults.questionStack),
    // Saved before stacks kept their names, it can't say where its own came from.
    questionStackName: saved.questionStackName ?? (saved.questionStack ? "" : defaults.questionStackName),
    ...withLifelines(saved, section("settings"), section("game"), section("question")),
    askTheAudience: section("askTheAudience"),
    presentation: section("presentation"),
    room: section("room"),
    audience: section("audience"),
    fastestFinger: section("fastestFinger"),
  };
}

// A game saved when there was one of each lifeline at most kept them by kind.
function withLifelines(
  saved: Partial<GameSnapshot>,
  settings: GameSnapshot["settings"] & { lifelinesAvailable?: unknown },
  game: GameSnapshot["game"] & { lifelines?: unknown; lifelinesEnabled?: unknown },
  question: GameSnapshot["question"],
): Pick<GameSnapshot, "settings" | "game" | "question"> {
  if (!saved.game || saved.settings?.lifelines) return { settings, game, question };
  const old = lifelinesFromKinds(saved as Parameters<typeof lifelinesFromKinds>[0]);
  delete settings.lifelinesAvailable;
  delete game.lifelines;
  delete game.lifelinesEnabled;
  return {
    settings: { ...settings, lifelines: old.slots },
    game: { ...game, lifelinesUsed: old.used, lifelinesOut: old.out },
    question: { ...question, lifelinesUsed: old.usedThisQuestion },
  };
}

// A game saved when there was room for only one custom stack holds the only
// copy of it, so it joins the saved ones. Returns whether anything changed.
export function adoptCustomStacks(saved: Partial<GameSnapshot>, game: GameSnapshot): boolean {
  if (saved.questionStackSavedId !== undefined) return false;
  const adopt = (name: string, questions: Question[]) =>
    name && questions.length && !isSampleName(name) ? saveStack(name, questions) : null;
  game.questionStackSavedId = adopt(game.questionStackName, game.questionStack);
  game.fallbackStackSavedId = adopt(game.fallbackStackName, game.fallbackStack);
  return true;
}

function loadPersisted(): GameSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    const game = withDefaults(saved);
    // Stored at once, so that one deleted later isn't adopted again.
    if (adoptCustomStacks(saved, game)) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
      } catch {
        // Storage is full; the game still loads.
      }
    }
    return game;
  } catch {
    return null;
  }
}

export function startControl() {
  if (role) return;
  role = "control";
  const persisted = loadPersisted();
  if (persisted) {
    // Connections belong to the page that made them, so a reload starts each
    // one afresh; the codes and keys carry over.
    persisted.room.status = "offline";
    persisted.room.error = null;
    persisted.room.presence = { displays: 0 };
    persisted.audience.status = "offline";
    persisted.audience.error = null;
    persisted.audience.members = 0;
    persisted.audience.roster = persisted.audience.roster.map((member) => ({ ...member, online: false }));
    Object.assign(state, persisted);
  }

  listenLocal((message) => {
    if (message.t === "state") applySnapshot(message.state, message.sentAt);
    else if (message.t === "event") dispatchEvent(message.event);
    else if (message.t === "hello") postLocal({ t: "state", state: snapshot(), sentAt: Date.now() });
  });
  postLocal({ t: "state", state: snapshot(), sentAt: Date.now() });
}

export function startLocalView() {
  if (role) return;
  role = "view";
  listenLocal((message) => {
    if (message.t === "state") applySnapshot(message.state, message.sentAt);
    else if (message.t === "event") dispatchEvent(message.event);
  });
  postLocal({ t: "hello" });
}

export function startRemoteView() {
  if (role) return;
  role = "view";
}
