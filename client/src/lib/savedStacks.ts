import { shallowRef } from "vue";
import type { Question } from "@/types";
import { newId } from "./ids";

// The host's own question stacks, kept in this browser so that loading one
// doesn't cost them another. The game plays a copy; see `keepSaved` in
// actions.ts for how edits get back here.
export interface SavedStack {
  id: string;
  name: string;
  questions: Question[];
}

const STORAGE_KEY = "millionaire:stacks";

function stored(): SavedStack[] {
  try {
    const stacks: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(stacks) ? stacks : [];
  } catch {
    return [];
  }
}

export const savedStacks = shallowRef(stored());

// Another control tab changed them.
if (typeof window !== "undefined") {
  window.addEventListener("storage", ({ key }) => {
    if (key === STORAGE_KEY || key === null) savedStacks.value = stored();
  });
}

// Returns whether there was room to store them.
function store(stacks: SavedStack[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stacks));
  } catch {
    return false;
  }
  savedStacks.value = stored();
  return true;
}

export const isSavedStack = (id: string | null) => savedStacks.value.some((stack) => stack.id === id);

// Adds a stack and returns its id, or null if the browser wouldn't keep it. A
// different stack of the same name stays, and the new one is numbered.
export function saveStack(name: string, questions: Question[]): string | null {
  const stacks = stored();
  const content = JSON.stringify(questions);
  const same = stacks.find((stack) => stack.name === name && JSON.stringify(stack.questions) === content);
  if (same) return same.id;
  const names = new Set(stacks.map((stack) => stack.name));
  let unique = name;
  for (let n = 2; names.has(unique); n++) unique = `${name} (${n})`;
  const id = newId();
  return store([...stacks, { id, name: unique, questions }]) ? id : null;
}

export function updateSavedStack(id: string, questions: Question[]): boolean {
  const stacks = stored();
  if (!stacks.some((stack) => stack.id === id)) return false;
  return store(stacks.map((stack) => (stack.id === id ? { ...stack, questions } : stack)));
}

export const deleteSavedStack = (id: string) => store(stored().filter((stack) => stack.id !== id));
