import { OPTION_LETTERS, type GameSnapshot, type OptionLetter } from "@/types";
import { formatOrder, formatTime, outcome, standings } from "@/lib/fastestFinger";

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

const screen = (components: unknown[], header = "Ask the Audience") => ({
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
const STAND_BY_FOR_ATA = "Stand by for **Ask the Audience**: if the contestant asks, the question will appear here for you to vote.";

const memberName = (game: GameSnapshot, memberId: string) =>
  game.audience.roster.find((member) => member.id === memberId)?.name;

const answerLabel = (game: GameSnapshot, letter: OptionLetter) =>
  `**${letter}:** ${game.question.question?.answers[letter] ?? ""}`;

const FASTEST_FINGER = "Fastest Finger First";
const ffScreen = (components: unknown[]) => screen(components, FASTEST_FINGER);

function fastestFingerScreen(game: GameSnapshot, memberId: string): AudienceScreen {
  const round = game.fastestFinger;
  const playing =
    round.phase === "rules"
      ? round.contestants.includes(memberId)
      : round.players.some((player) => player.id === memberId);
  if (!playing) {
    return ffScreen([textBox(`**Fastest Finger First** is being played. Watch the stage!<br />${STAND_BY_FOR_ATA}`)]);
  }

  const question = round.question;
  if (round.phase === "rules" || !question || !round.roundId) {
    return ffScreen([
      textBox(
        "You're playing **Fastest Finger First**!<br />When the answers appear, tap all four in the right order, then press **Submit**. The fastest correct answer goes to the hot seat.<br />**Stand by:** the question is about to be revealed.",
      ),
    ]);
  }
  if (round.phase === "question") {
    return ffScreen([textBox(question.text), textBox("**Get ready:** the answers are about to appear!")]);
  }

  const response = round.responses[memberId];
  if (round.phase === "answering" && !response) {
    return ffScreen([
      textBox(question.text),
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
          submit: { label: "Submit" },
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
      return ffScreen([textBox(`**You won!** You were the fastest, in ${formatTime(mine.ms!)} seconds. Come on down to the hot seat!`)]);
    }
    if (result.kind === "tie" && result.ids.includes(memberId)) {
      return ffScreen([
        textBox(`**You tied for the fastest** at ${formatTime(mine.ms!)} seconds! Stand by for the host.`),
      ]);
    }
    if (mine.correct) {
      return ffScreen([
        textBox(`**Correct**, in ${formatTime(mine.ms!)} seconds, but someone was faster. You didn't win this time.<br />${STAND_BY_FOR_ATA}`),
      ]);
    }
    return ffScreen([
      textBox(`**You didn't win this time.** The correct order was **${formatOrder(question.order)}**.<br />${STAND_BY_FOR_ATA}`),
    ]);
  }

  if (response) {
    return ffScreen([
      textBox(`**Answer received!** You answered **${formatOrder(response.answer)}** in ${formatTime(response.ms)} seconds. Good luck!`),
    ]);
  }
  return ffScreen([textBox(`**Time's up!** No answer this time.<br />${STAND_BY_FOR_ATA}`)]);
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
  // The contestant needs their phone no more.
  if (game.fastestFinger.hotSeat === memberId) {
    return screen([textBox("**You're in the hot seat!** Good luck! You won't need your phone again this game.")], "Hot Seat");
  }
  if (game.fastestFinger.phase !== "idle") return fastestFingerScreen(game, memberId);
  const { voting, voteId, votes, roomCodeRevealed } = game.askTheAudience;
  const question = game.question.question;

  if (voting && voteId && question) {
    const vote = votes[memberId];
    if (vote) return screen([textBox(`**Vote received!** You voted ${answerLabel(game, vote)}. Thanks!`)]);
    return screen([
      textBox(question.text),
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

  if (voteId) return screen([textBox("**Voting has closed.** Thanks for playing along!")]);
  if (roomCodeRevealed) {
    return screen([textBox("**The contestant is asking the audience!** Get ready: the question is about to appear.")]);
  }
  const name = memberName(game, memberId);
  const welcome = name ? `**Welcome to the audience, ${name}!**` : "**Welcome to the audience!**";
  const fastestFinger = game.fastestFinger.contestants.includes(memberId)
    ? "<br />You're in **Fastest Finger First**: stand by for the rules."
    : "";
  return screen([textBox(`${welcome} You're connected.${fastestFinger}<br />${STAND_BY_FOR_ATA}`)]);
}
