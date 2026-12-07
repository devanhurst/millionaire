import { describe, expect, it } from "vitest";
import { questionCues, roundPlace, roundsOf } from "./rounds";
import type { Question } from "@/types";

const stackOf = (length: number, havens: number[]) =>
  Array.from(
    { length },
    (_, index) => ({ number: index + 1, value: index + 1, safety: havens.includes(index + 1) }) as Question,
  );

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const slots = (stack: Question[]) => stack.map((question) => roundPlace(stack, question.number).slot);

describe("rounds", () => {
  const fifteen = stackOf(15, [5, 10, 15]);
  const twelve = stackOf(12, [2, 7, 12]);

  it("splits the stack after each safe haven", () => {
    expect(roundsOf(fifteen)).toEqual([range(1, 5), range(6, 10), range(11, 15)]);
    expect(roundsOf(twelve)).toEqual([[1, 2], range(3, 7), range(8, 12)]);
  });

  it("plays the 15-question show's sounds by number", () => {
    expect(slots(fifteen)).toEqual(range(1, 15));
  });

  it("lines a 12-question game's rounds up on their safe havens", () => {
    expect(slots(twelve)).toEqual([1, 5, ...range(6, 10), ...range(11, 15)]);
  });

  it("ends a short round on its safe haven's sounds", () => {
    expect(slots(stackOf(9, [3, 6, 9]))).toEqual([1, 2, 5, 8, 9, 10, 13, 14, 15]);
  });

  it("repeats a long round's fourth slot until its final question", () => {
    expect(slots(stackOf(17, [5, 12, 17]))).toEqual([...range(1, 5), 6, 7, 8, 9, 9, 9, 10, ...range(11, 15)]);
    expect(slots(stackOf(19, [7, 12, 19]))).toEqual([1, 2, 3, 4, 4, 4, 5, ...range(6, 10), 11, 12, 13, 14, 14, 14, 15]);
  });

  it("goes by number when no safe haven splits the stack", () => {
    expect(slots(stackOf(15, []))).toEqual(range(1, 15));
    expect(slots(stackOf(15, [15]))).toEqual(range(1, 15));
  });
});

describe("questionCues", () => {
  const twelve = stackOf(12, [2, 7, 12]);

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

  it("plays round 1's safe haven under the same bed, then its own correct answer", () => {
    expect(questionCues(twelve, 2)).toMatchObject({
      lightsDown: null,
      thinkMusic: null,
      finalAnswer: null,
      correctAnswer: "correct-answer:5",
      correctIsSting: false,
      lights: "round-1",
    });
  });

  it("opens round 2 with question 6's sounds", () => {
    expect(questionCues(twelve, 3)).toMatchObject({
      lightsDown: "lights-down:6",
      thinkMusic: "think-music:6",
      finalAnswer: "final-answer:6",
      correctAnswer: "correct-answer:6",
      correctIsSting: false,
      wrongAnswer: "wrong-answer:6",
      lights: "round-2",
    });
  });

  it("gives each of round 2's questions its own lights-down and bed", () => {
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

describe("while the contestant has still to pick their second net", () => {
  // Only the first net and the top are safe havens so far.
  const open = stackOf(15, [5, 15]);
  const pendingSlots = (stack: Question[]) =>
    stack.map((question) => roundPlace(stack, question.number, true).slot);

  it("plays round 2 after the first net, holding its fourth track, and the top prize last", () => {
    expect(pendingSlots(open)).toEqual([...range(1, 5), 6, 7, 8, 9, 9, 9, 9, 9, 9, 15]);
  });

  it("lights round 2 until the top prize", () => {
    expect(questionCues(open, 9, true).lights).toBe("round-2");
    expect(questionCues(open, 15, true)).toMatchObject({ lights: "round-3", thinkMusic: "think-music:15" });
  });

  it("lines up the rounds once the net is picked, round 3 back from the top", () => {
    expect(slots(stackOf(15, [5, 9, 15]))).toEqual([...range(1, 5), 7, 8, 9, 10, 11, 12, 13, 14, 14, 15]);
    expect(slots(stackOf(15, [5, 12, 15]))).toEqual([...range(1, 5), 6, 7, 8, 9, 9, 9, 10, 13, 14, 15]);
  });
});
