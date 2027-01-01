import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GameSnapshot } from "@/types";
import { loadQuestionStack, moveQuestion, setFallbackStack, setFormat, setQuestionValue, updateQuestion } from "@/state/actions";
import { defaultSnapshot } from "@/state/defaults";
import { adoptCustomStacks, startControl, state } from "@/state/store";
import { bobHouse, kevinSmith } from "./questionStacks";
import { deleteSavedStack, isSavedStack, savedStacks, saveStack } from "./savedStacks";

const names = () => savedStacks.value.map(({ name }) => name);
const questionsOf = (id: string | null) => savedStacks.value.find((stack) => stack.id === id)!.questions;

describe("saved stacks", () => {
  let full = false;
  beforeEach(() => {
    full = false;
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (full) throw new Error("QuotaExceededError");
        stored.set(key, value);
      },
    });
    savedStacks.value = [];
    startControl();
    Object.assign(state, defaultSnapshot());
  });

  it("keeps several, numbering a different one of the same name", () => {
    const first = saveStack("Quiz", bobHouse);
    expect(saveStack("Quiz", bobHouse)).toBe(first);
    saveStack("Quiz", kevinSmith);
    saveStack("Other", kevinSmith);
    expect(names()).toEqual(["Quiz", "Quiz (2)", "Other"]);
    deleteSavedStack(first!);
    expect(names()).toEqual(["Quiz (2)", "Other"]);
  });

  it("says when there's no room", () => {
    full = true;
    expect(saveStack("Quiz", bobHouse)).toBeNull();
    expect(names()).toEqual([]);
  });

  it("carries edits through to the saved stack only", () => {
    const main = saveStack("Main", bobHouse);
    const other = saveStack("Other", kevinSmith);
    loadQuestionStack(bobHouse, "Main", main);
    setFallbackStack(kevinSmith, "Other", other);
    updateQuestion(0, { ...bobHouse[0], text: "Edited" });
    setQuestionValue(0, 7);
    expect(questionsOf(main)[0]).toMatchObject({ text: "Edited", value: 7 });
    moveQuestion(0, 1, "fallbackStack");
    expect(questionsOf(other)[1].text).toBe(kevinSmith[0].text);

    loadQuestionStack(kevinSmith, "Kevin Smith");
    updateQuestion(0, { ...kevinSmith[0], text: "Not saved" });
    expect(questionsOf(main)[0].text).toBe("Edited");
  });

  it("lets go of a saved stack it can't carry an edit to", () => {
    const id = saveStack("Main", bobHouse);
    loadQuestionStack(bobHouse, "Main", id);
    full = true;
    setQuestionValue(0, 7);
    expect(state.questionStack[0].value).toBe(7);
    expect(state.questionStackSavedId).toBeNull();
  });

  it("leaves the saved stack whole when the format changes", () => {
    const id = saveStack("Main", bobHouse);
    loadQuestionStack(bobHouse, "Main", id);
    const length = bobHouse.length;
    setFormat(length === 15 ? 12 : 15);
    expect(state.questionStackName).toBe("Main");
    expect(state.questionStackSavedId).toBeNull();
    updateQuestion(0, { ...bobHouse[0], text: "Edited" });
    expect(questionsOf(id)).toHaveLength(length);
    expect(questionsOf(id)[0].text).toBe(bobHouse[0].text);
  });

  it("adopts the custom stack of a game saved before there were several", () => {
    const game = { ...defaultSnapshot(), questionStack: bobHouse, questionStackName: "My quiz" };
    const old: Partial<GameSnapshot> = { ...game };
    delete old.questionStackSavedId;
    expect(adoptCustomStacks(old, game)).toBe(true);
    expect(names()).toEqual(["My quiz"]);
    expect(isSavedStack(game.questionStackSavedId)).toBe(true);
    expect(adoptCustomStacks(game, game)).toBe(false);

    const sample = defaultSnapshot();
    adoptCustomStacks({}, sample);
    expect(names()).toEqual(["My quiz"]);
  });
});
