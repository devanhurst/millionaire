import { OPTION_LETTERS, type GameSnapshot, type OptionLetter } from "@/types";
import { translate } from "@/i18n";
import { formatOrder, formatTime, outcome, standings } from "@/lib/fastestFinger";
import { plainQuestion } from "@/lib/questionText";

// The screens Hackbox shows on the audience's phones. Each is a complete
// member state: Hackbox replaces a phone's whole screen with every update.

const BORDER = "#7391CA";
const GOLD = "#FAA516";
export const VOTE_EVENT = "vote";
export const FASTEST_FINGER_EVENT = "fastest-finger";

const THEME = {
  header: { color: "black", background: GOLD },
  main: { background: "black" },
};

const textBox = (text: string) => ({
  type: "Text",
  props: {
    text,
    style: { color: "white", background: "black", border: `4px solid ${BORDER}`, textAlign: "center" },
  },
});

const screen = (components: unknown[], header = translate("phones.header")) => ({
  theme: THEME,
  ui: { header: { text: header }, main: { align: "start", components } },
});

const CHOICE_STYLE = {
  align: "start",
  color: "white",
  background: "black",
  border: `2px solid ${BORDER}`,
  hover: { background: GOLD, color: "black" },
};

// A choice's value carries the vote it belongs to, so a tap on a screen left
// over from an earlier vote is ignored.
export const choiceValue = (voteId: string, letter: OptionLetter) => `${voteId}:${letter}`;

export function parseChoice(value: unknown): { voteId: string; answer: OptionLetter } | null {
  if (typeof value !== "string") return null;
  const split = value.lastIndexOf(":");
  const voteId = value.slice(0, split);
  const answer = value.slice(split + 1) as OptionLetter;
  return split > 0 && OPTION_LETTERS.includes(answer) ? { voteId, answer } : null;
}

export type AudienceScreen = ReturnType<typeof screen>;

// Fastest Finger sends the choices in the order they were tapped, each
// carrying the round it belongs to.
export function parseOrder(value: unknown): { roundId: string; answer: OptionLetter[] } | null {
  if (!Array.isArray(value) || !value.length) return null;
  const choices = value.map(parseChoice);
  if (choices.some((choice) => !choice)) return null;
  const roundId = choices[0]!.voteId;
  if (choices.some((choice) => choice!.voteId !== roundId)) return null;
  return { roundId, answer: choices.map((choice) => choice!.answer) };
}

// Every screen says where the game is and what comes next, so a phone that
// shows something is plainly still connected.
const standBy = () => translate("phones.standBy");

const memberName = (game: GameSnapshot, memberId: string) =>
  game.audience.roster.find((member) => member.id === memberId)?.name;

const answerLabel = (game: GameSnapshot, letter: OptionLetter) =>
  `**${letter}:** ${game.question.question?.answers[letter] ?? ""}`;

const ffScreen = (components: unknown[]) => screen(components, translate("phones.fastestFinger"));

function fastestFingerScreen(game: GameSnapshot, memberId: string): AudienceScreen {
  const round = game.fastestFinger;
  const playing =
    round.phase === "rules"
      ? round.contestants.includes(memberId)
      : round.players.some((player) => player.id === memberId);
  if (!playing) {
    return ffScreen([textBox(translate("phones.watching", { standBy: standBy() }))]);
  }

  const question = round.question;
  if (round.phase === "rules" || !question || !round.roundId) {
    return ffScreen([
      textBox(translate("phones.playing")),
    ]);
  }
  if (round.phase === "question") {
    return ffScreen([textBox(plainQuestion(question.text)), textBox(translate("phones.getReady"))]);
  }

  const response = round.responses[memberId];
  if (round.phase === "answering" && !response) {
    return ffScreen([
      textBox(plainQuestion(question.text)),
      {
        type: "Choices",
        props: {
          event: FASTEST_FINGER_EVENT,
          multiSelect: true,
          choices: OPTION_LETTERS.map((letter, index) => ({
            label: `**${letter}:** ${question.answers[letter]}`,
            value: choiceValue(round.roundId!, letter),
            keys: [letter, String(index + 1)],
          })),
          submit: { label: translate("phones.submit") },
          style: CHOICE_STYLE,
        },
      },
    ]);
  }

  if (round.phase === "results" && round.winnerShown) {
    const rows = standings(round.players, round.responses, question.order);
    const mine = rows.find((row) => row.id === memberId)!;
    const result = outcome(rows);
    if (result.kind === "winner" && result.id === memberId) {
      return ffScreen([textBox(translate("phones.won", { seconds: formatTime(mine.ms!) }))]);
    }
    if (result.kind === "tie" && result.ids.includes(memberId)) {
      return ffScreen([
        textBox(translate("phones.tied", { seconds: formatTime(mine.ms!) })),
      ]);
    }
    if (mine.correct) {
      return ffScreen([
        textBox(translate("phones.correctSlower", { seconds: formatTime(mine.ms!), standBy: standBy() })),
      ]);
    }
    return ffScreen([
      textBox(translate("phones.lost", { order: formatOrder(question.order), standBy: standBy() })),
    ]);
  }

  if (response) {
    return ffScreen([
      textBox(translate("phones.received", { order: formatOrder(response.answer), seconds: formatTime(response.ms) })),
    ]);
  }
  return ffScreen([textBox(translate("phones.timesUp", { standBy: standBy() }))]);
}

// What the phones' screens depend on, beyond each member's own answer or vote.
export function screenWatchKey(game: GameSnapshot): string {
  const { voting, voteId, roomCodeRevealed } = game.askTheAudience;
  const question = game.question.question;
  const round = game.fastestFinger;
  return JSON.stringify([
    voting,
    voteId,
    roomCodeRevealed,
    voting ? question?.text : null,
    voting ? question?.answers : null,
    round.phase,
    round.roundId,
    round.phase === "rules" ? round.contestants : round.players,
    round.question,
    round.winnerShown,
    round.hotSeat,
    // Members are greeted by name once they're on the roster.
    game.audience.roster.map((member) => member.id),
  ]);
}

// The header is always the member's own name.
export function audienceScreen(game: GameSnapshot, memberId: string): AudienceScreen {
  const built = buildScreen(game, memberId);
  const name = memberName(game, memberId);
  return name ? { ...built, ui: { ...built.ui, header: { text: name } } } : built;
}

function buildScreen(game: GameSnapshot, memberId: string): AudienceScreen {
  // Until the room is next asked something: see resetRoom.
  if (game.fastestFinger.hotSeat === memberId) {
    return screen([textBox(translate("phones.hotSeat"))], translate("phones.hotSeatHeader"));
  }
  if (game.fastestFinger.phase !== "idle") return fastestFingerScreen(game, memberId);
  const { voting, voteId, votes, roomCodeRevealed } = game.askTheAudience;
  const question = game.question.question;

  if (voting && voteId && question) {
    const vote = votes[memberId];
    if (vote) return screen([textBox(translate("phones.voteReceived", { answer: answerLabel(game, vote) }))]);
    return screen([
      textBox(plainQuestion(question.text)),
      {
        type: "Choices",
        props: {
          event: VOTE_EVENT,
          multiSelect: false,
          choices: OPTION_LETTERS.map((letter, index) => ({
            label: `**${letter}:** ${question.answers[letter]}`,
            value: choiceValue(voteId, letter),
            keys: [letter, String(index + 1)],
          })),
          style: CHOICE_STYLE,
        },
      },
    ]);
  }

  if (voteId) return screen([textBox(translate("phones.voteClosed"))]);
  if (roomCodeRevealed) {
    return screen([textBox(translate("phones.asking"))]);
  }
  const name = memberName(game, memberId);
  const welcome = name ? translate("phones.welcomeNamed", { name }) : translate("phones.welcome");
  const fastestFinger = game.fastestFinger.contestants.includes(memberId) ? translate("phones.inFastestFinger") : "";
  return screen([textBox(translate("phones.connected", { welcome, fastestFinger, standBy: standBy() }))]);
}
