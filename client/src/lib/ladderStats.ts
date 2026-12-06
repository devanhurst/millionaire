import type { Question } from "@/types";

export interface LadderStats {
  /** Questions left to answer to reach the top of the ladder. */
  questionsAway: number;
  /** What the contestant walks away with if they stop now. */
  banked: number;
  /** What a correct answer to the next question is worth, if there is one. */
  playingFor: number | undefined;
  /** What they leave with on a wrong answer: the last safe haven passed. */
  guaranteed: number;
  /** What a wrong answer costs them. */
  atRisk: number;
}

// The figures the host works from, shared by the host screen and the control panel.
export function ladderStats(stack: Question[], correctAnswers: number): LadderStats {
  const banked = correctAnswers === 0 ? 0 : (stack[correctAnswers - 1]?.value ?? 0);
  const guaranteed = Math.max(
    0,
    ...stack.filter((question) => question.safety && question.value <= banked).map((question) => question.value),
  );
  return {
    questionsAway: stack.length - correctAnswers,
    banked,
    playingFor: stack[correctAnswers]?.value,
    guaranteed,
    atRisk: banked - guaranteed,
  };
}
