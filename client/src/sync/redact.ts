import type { FastestFingerState, GameSnapshot, OptionLetter, Question } from "@/types";
import { HOST_GRAPHIC } from "@/lib/graphicLinks";

const BLANK_ANSWERS: Record<OptionLetter, string> = { A: "", B: "", C: "", D: "" };

// What a remote display of `graphic` may see. A display link can end up in the
// wrong hands (the player is handed theirs), so only the host screen gets the
// correct answer, the notes and the questions still to come; every other
// graphic gets the game as the audience sees it. No display gets the display
// keys, individual ballots or the audience's Hackbox ids, which would let
// someone answer as another member.
export function displayState(game: GameSnapshot, graphic: string): GameSnapshot {
  const copy = structuredClone(game);
  copy.room.hostKey = null;
  copy.askTheAudience.votes = {};
  copy.audience.roster = [];
  copy.questionStackName = "";
  copy.fallbackStackName = "";
  const host = graphic === HOST_GRAPHIC;
  copy.fastestFinger = fastestFingerForDisplay(copy.fastestFinger, host);
  if (host) return copy;

  // The ladder needs only each question's value.
  copy.questionStack = copy.questionStack.map((question) => blankQuestion(question));
  copy.fallbackStack = [];
  const current = copy.question.question;
  if (current) {
    copy.question.question = {
      ...blankQuestion(current),
      text: current.text,
      answers: current.answers,
      ...(copy.question.answerRevealed || copy.question.switchPhase === "revealed" ? { correctAnswer: current.correctAnswer } : {}),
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

// Players are known to displays by their seat. Before the results, other
// graphics see neither the answers nor more of the order than is revealed.
function fastestFingerForDisplay(round: FastestFingerState, host: boolean): FastestFingerState {
  const seats = new Map(round.players.map((player, index) => [player.id, `seat-${index + 1}`]));
  const results = round.phase === "board" || round.phase === "results";
  const responses = Object.fromEntries(
    Object.entries(round.responses)
      .filter(([id]) => seats.has(id))
      .map(([id, response]) => [seats.get(id)!, response]),
  );
  const question = round.question && {
    ...round.question,
    order: host || results ? round.question.order : round.question.order.slice(0, round.revealed),
    note: host ? round.question.note : "",
  };
  return {
    ...round,
    contestants: [],
    hotSeat: null,
    questions: host ? round.questions : [],
    players: round.players.map((player) => ({ ...player, id: seats.get(player.id)! })),
    question,
    responses: host || results ? responses : {},
  };
}
