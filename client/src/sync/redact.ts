import type { GameSnapshot, OptionLetter, Question } from "@/types";
import { HOST_GRAPHIC } from "@/lib/graphicLinks";

const BLANK_ANSWERS: Record<OptionLetter, string> = { A: "", B: "", C: "", D: "" };

// What a remote display of `graphic` may see. A display link can end up in the
// wrong hands (the player is handed theirs), so only the host screen gets the
// correct answer, the notes and the questions still to come; every other
// graphic gets the game as the audience sees it. No display gets the display
// keys or individual ballots.
export function displayState(game: GameSnapshot, graphic: string): GameSnapshot {
  const copy = structuredClone(game);
  copy.room.displayKeys = null;
  copy.askTheAudience.votes = {};
  if (graphic === HOST_GRAPHIC) return copy;

  // The ladder needs only each question's value.
  copy.questionStack = copy.questionStack.map((question) => blankQuestion(question));
  const current = copy.question.question;
  if (current) {
    copy.question.question = {
      ...blankQuestion(current),
      text: current.text,
      answers: current.answers,
      ...(copy.question.answerRevealed ? { correctAnswer: current.correctAnswer } : {}),
    };
  }
  return copy;
}

function blankQuestion({ number, value, safety }: Question): Question {
  return {
    number,
    value,
    safety,
    text: "",
    answers: { ...BLANK_ANSWERS },
    // Not a letter, so it matches no answer.
    correctAnswer: "" as OptionLetter,
    fiftyFifty: "" as OptionLetter,
    questionNote: "",
    answerNote: "",
  };
}
