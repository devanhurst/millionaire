import { describe, expect, it } from "vitest";
import { questionCues, slotFor, withFormatSafetyNets } from "./rounds";
import type { Question } from "@/types";

const stackOf = (length: number, havens: number[] = []) =>
  Array.from(
    { length },
    (_, index) => ({ number: index + 1, value: index + 1, safety: havens.includes(index + 1) }) as Question,
  );

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const slots = (stack: Question[]) => stack.map((question) => slotFor(stack, question.number));
const havens = (stack: Question[]) => stack.filter((question) => question.safety).map((question) => question.number);

describe("formats", () => {
  it("plays the 15-question show's sounds by number", () => {
    expect(slots(stackOf(15))).toEqual(range(1, 15));
  });

  it("plays a 12-question game's round 1 as questions 1 and 5, and the rest as 6–15", () => {
    expect(slots(stackOf(12))).toEqual([1, 5, ...range(6, 15)]);
  });

  it("puts the safety nets where the format has them, whatever the stack says", () => {
    expect(havens(withFormatSafetyNets(stackOf(15, [3, 8])))).toEqual([5, 10, 15]);
    expect(havens(withFormatSafetyNets(stackOf(12, [5, 10, 12])))).toEqual([2, 7, 12]);
    expect(havens(withFormatSafetyNets(stackOf(13, [5, 10])))).toEqual([]);
  });
});

describe("questionCues", () => {
  const twelve = stackOf(12);

  it("starts round 1's one bed on its first question", () => {
    expect(questionCues(twelve, 1)).toMatchObject({
      lightsDown: "lights-down:1",
      thinkMusic: "think-music:1",
      finalAnswer: null,
      correctAnswer: "correct-answer:1",
      correctIsSting: true,
      wrongAnswer: "wrong-answer:1",
      lights: "round-1",
    });
  });

  it("plays round 1's safety net under the same bed, then its own correct answer", () => {
    expect(questionCues(twelve, 2)).toMatchObject({
      lightsDown: null,
      thinkMusic: null,
      finalAnswer: null,
      correctAnswer: "correct-answer:5",
      correctIsSting: false,
      lights: "round-1",
    });
  });

  it("keeps round 1's lights down until its safe haven question", () => {
    // In the 12-question format round 1 is questions 1–2; the safe haven is 2.
    expect(questionCues(twelve, 1).lightsStayDownIfCorrect).toBe(true);
    expect(questionCues(twelve, 2).lightsStayDownIfCorrect).toBe(false);
    const fifteen = stackOf(15);
    for (let number = 1; number <= 4; number++) expect(questionCues(fifteen, number).lightsStayDownIfCorrect).toBe(true);
    for (let number = 5; number <= 15; number++) expect(questionCues(fifteen, number).lightsStayDownIfCorrect).toBe(false);
  });

  it("gives each question after round 1 its own lights-down and bed", () => {
    expect(questionCues(twelve, 3)).toMatchObject({
      lightsDown: "lights-down:6",
      thinkMusic: "think-music:6",
      finalAnswer: "final-answer:6",
      correctIsSting: false,
      lights: "round-2",
    });
    expect(questionCues(twelve, 4)).toMatchObject({ lightsDown: "lights-down:7", thinkMusic: "think-music:7" });
  });

  it("plays the top prize's sounds on the last question", () => {
    expect(questionCues(twelve, 12)).toMatchObject({
      lightsDown: "lights-down:15",
      thinkMusic: "think-music:15",
      finalAnswer: "final-answer:15",
      correctAnswer: "correct-answer:15",
      wrongAnswer: "wrong-answer:15",
      lights: "round-3",
    });
  });
});
