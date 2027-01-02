import type { FastestFingerState, OptionLetter, QuestionState } from "@/types";
import { OPTION_LETTERS } from "@/types";

// The round's question as the main game's question strap draws it: the
// question first, then all four answers at once when the keypads open.
export function fastestFingerQuestionState(round: FastestFingerState): QuestionState {
  const question = round.question;
  const shown = round.phase === "answering";
  return {
    question: question && {
      number: 0,
      value: 0,
      safety: false,
      text: question.text,
      answers: question.answers,
      // Not a letter, so it marks no answer.
      correctAnswer: "" as OptionLetter,
      fiftyFifty: "" as OptionLetter,
      questionNote: "",
      answerNote: "",
    },
    lockedAnswer: null,
    answerRevealed: false,
    answerVisibility: Object.fromEntries(OPTION_LETTERS.map((letter) => [letter, shown])) as Record<OptionLetter, boolean>,
    lifelinesUsed: [],
    walkedAway: false,
    switchPhase: null,
    doubleDip: null,
  };
}
