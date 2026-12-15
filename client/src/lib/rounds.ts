import type { LightState, Question } from "@/types";

// The game is played in one of two formats, chosen by the stack's length. Each
// plays in three rounds, the first two ending on a safety net and the last on
// the top prize. The safety nets are fixed by the format, whatever the stack
// says.
//
// The sounds were cut for the 15-question show, whose rounds are 1–5, 6–10 and
// 11–15. Every question plays the sounds of the question in that show that
// holds the same place in its round, its "slot". In the 12-question format,
// round 1 is questions 1–2: question 2 plays question 5's sounds, and the rest
// play like 6–15.
export interface GameFormat {
  length: number;
  // The safety nets below the top prize.
  safetyNets: number[];
  // The slot of each question, in order.
  slots: number[];
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const FORMATS: readonly GameFormat[] = [
  { length: 15, safetyNets: [5, 10], slots: range(1, 15) },
  { length: 12, safetyNets: [2, 7], slots: [1, 5, ...range(6, 15)] },
];

export const formatFor = (stack: readonly Question[]): GameFormat | undefined =>
  FORMATS.find((format) => format.length === stack.length);

export const PLAYABLE_LENGTHS = FORMATS.map((format) => format.length);

// The stack with its safety nets where its format puts them, and the top prize
// marked too. A stack of any other length has none until it is trimmed to one.
export function withFormatSafetyNets(stack: Question[]): Question[] {
  const format = formatFor(stack);
  stack.forEach((question, index) => {
    question.safety = !!format && (format.safetyNets.includes(index + 1) || index === stack.length - 1);
  });
  return stack;
}

export const slotFor = (stack: readonly Question[], number: number): number =>
  formatFor(stack)?.slots[number - 1] ?? Math.min(Math.max(number, 1), 15);

// The cues a question plays, or null where it plays none.
export interface QuestionCues {
  lightsDown: string | null;
  thinkMusic: string | null;
  finalAnswer: string | null;
  correctAnswer: string;
  // Round 1's correct answers play over its bed, its safety net's excepted;
  // the rest replace everything.
  correctIsSting: boolean;
  wrongAnswer: string;
  lights: LightState;
  // Round 1 plays with the lights down from question 1; a correct answer
  // leaves them down until its safe haven question (or a wrong answer).
  lightsStayDownIfCorrect: boolean;
}

export function questionCues(stack: readonly Question[], number: number): QuestionCues {
  const slot = slotFor(stack, number);
  const roundOne = slot <= 5;
  // Round 1 plays under one bed, started by its first question; every
  // question after it has its own lights-down and think music.
  const ownBed = slot === 1 || !roundOne;
  return {
    lightsDown: ownBed ? `lights-down:${slot}` : null,
    thinkMusic: ownBed ? `think-music:${slot}` : null,
    finalAnswer: roundOne ? null : `final-answer:${slot}`,
    correctAnswer: `correct-answer:${slot}`,
    correctIsSting: slot <= 4,
    wrongAnswer: `wrong-answer:${slot}`,
    lights: roundOne ? "round-1" : slot <= 10 ? "round-2" : "round-3",
    lightsStayDownIfCorrect: slot < 5,
  };
}
