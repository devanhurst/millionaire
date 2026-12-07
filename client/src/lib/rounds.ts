import type { LightState, Question } from "@/types";

// The game plays in rounds, each ending on a safe haven, the last ending on
// the top prize. The sounds belong to a question's place in its round, not to
// its number: they were cut for the 15-question show, whose rounds are 1–5,
// 6–10 and 11–15. Every question is played with the sounds of the question in
// that show that holds the same place, its "slot".
//
// - Round 1 plays under one think-music bed from its first question to its
//   safe haven, which takes slot 5's sounds.
// - The last round takes slots 11–15 and any round between them 6–10, so a
//   safe haven always sounds like one and the top prize like the top prize.
//   A round of five or fewer is lined up on its final question, so a short
//   round skips its lowest slots.
// - A round of more than five questions, round 1 included, plays its first
//   three questions on its first three slots, then repeats its fourth slot
//   until the final question takes the fifth.
// - When the contestant has still to pick their second safety net, the round
//   after the first net is round 2 with no end yet: it climbs to its fourth
//   slot and stays there. Only the top prize plays slot 15.

export type RoundKind = 1 | 2 | 3;

export interface RoundPlace {
  kind: RoundKind;
  // Where the question sits in its round, from 0, and how long the round is.
  position: number;
  length: number;
  // The question in the 15-question show whose sounds this one plays.
  slot: number;
}

const ROUND_LENGTH = 5;

// The stack split into rounds, each a run of question numbers.
export function roundsOf(stack: readonly Question[]): number[][] {
  const rounds: number[][] = [];
  let current: number[] = [];
  stack.forEach((question, index) => {
    current.push(question.number);
    if (question.safety || index === stack.length - 1) {
      rounds.push(current);
      current = [];
    }
  });
  return rounds;
}

// Without at least one safe haven short of the top, there are no rounds to
// line up, so each question plays the sounds of its own number.
function byNumber(number: number): RoundPlace {
  const slot = Math.min(Math.max(number, 1), 15);
  const kind: RoundKind = slot <= 5 ? 1 : slot <= 10 ? 2 : 3;
  const start = (kind - 1) * ROUND_LENGTH + 1;
  return { kind, position: slot - start, length: ROUND_LENGTH, slot };
}

export function roundPlace(stack: readonly Question[], number: number, netPending = false): RoundPlace {
  const rounds = roundsOf(stack);
  const roundIndex = rounds.findIndex((round) => round.includes(number));
  if (rounds.length < 2 || roundIndex < 0) return byNumber(number);

  const round = rounds[roundIndex];
  const position = round.indexOf(number);
  const length = round.length;
  const fromEnd = length - 1 - position;

  if (netPending && roundIndex > 0 && roundIndex === rounds.length - 1) {
    if (fromEnd === 0) return { kind: 3, position, length, slot: 3 * ROUND_LENGTH };
    return { kind: 2, position, length, slot: ROUND_LENGTH + Math.min(position + 1, ROUND_LENGTH - 1) };
  }

  const kind: RoundKind = roundIndex === 0 ? 1 : roundIndex === rounds.length - 1 ? 3 : 2;
  const base = (kind - 1) * ROUND_LENGTH;
  // Round 1's earlier questions all share one bed, so they start from its
  // first slot even when the round is short.
  const lineUpOnEnd = kind !== 1 && length <= ROUND_LENGTH;
  const step =
    fromEnd === 0 ? ROUND_LENGTH : lineUpOnEnd ? ROUND_LENGTH - fromEnd : Math.min(position + 1, ROUND_LENGTH - 1);
  return { kind, position, length, slot: base + step };
}

// The cues a question plays, or null where it plays none.
export interface QuestionCues {
  lightsDown: string | null;
  thinkMusic: string | null;
  finalAnswer: string | null;
  correctAnswer: string;
  // Round 1's correct answers play over its bed; the rest replace everything.
  correctIsSting: boolean;
  wrongAnswer: string;
  lights: LightState;
}

export function questionCues(stack: readonly Question[], number: number, netPending = false): QuestionCues {
  const { kind, position, length, slot } = roundPlace(stack, number, netPending);
  const roundOne = kind === 1;
  // Round 1 shares one bed, started by its first question; every question
  // after it has its own lights-down and think music.
  const ownBed = !roundOne || position === 0;
  return {
    lightsDown: ownBed ? `lights-down:${roundOne ? 1 : slot}` : null,
    thinkMusic: ownBed ? `think-music:${roundOne ? 1 : slot}` : null,
    finalAnswer: roundOne ? null : `final-answer:${slot}`,
    correctAnswer: `correct-answer:${slot}`,
    correctIsSting: roundOne && position < length - 1,
    wrongAnswer: `wrong-answer:${slot}`,
    lights: `round-${kind}`,
  };
}
