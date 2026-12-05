import { OPTION_LETTERS, type GameSnapshot, type OptionLetter } from "@/types";

// The screens Hackbox shows on the audience's phones. Each is a complete
// member state: Hackbox replaces a phone's whole screen with every update.

const BORDER = "#7391CA";
const GOLD = "#FAA516";
export const VOTE_EVENT = "vote";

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

const screen = (components: unknown[]) => ({
  theme: THEME,
  ui: { header: { text: "Ask the Audience" }, main: { align: "start", components } },
});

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

export function audienceScreen(game: GameSnapshot, memberId: string): AudienceScreen {
  const { voting, voteId, votes } = game.askTheAudience;
  const question = game.question.question;

  if (voting && voteId && question) {
    const vote = votes[memberId];
    if (vote) return screen([textBox(`You voted **${vote}**. Thanks!`)]);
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
          style: {
            align: "start",
            color: "white",
            background: "black",
            border: `2px solid ${BORDER}`,
            hover: { background: GOLD, color: "black" },
          },
        },
      },
    ]);
  }

  if (voteId) return screen([textBox("Voting has closed. Thanks for playing along!")]);
  return screen([textBox("Welcome to the audience! Hang tight: the question will appear here when it's time to vote.")]);
}
