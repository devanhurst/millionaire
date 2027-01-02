import type { GameSnapshot, Lifeline, LifelineSlot, QuestionState } from "@/types";
import { LIFELINE_KINDS } from "@/types";

// As many as the money tree and the lifelines lozenge have room for.
export const MAX_LIFELINES = 5;

export interface GameLifeline {
  id: string;
  kind: Lifeline;
  used: boolean;
}

// The lifelines in the game, used or not, in the order the host put them.
export const lifelinesInGame = ({ settings, game }: Pick<GameSnapshot, "settings" | "game">): GameLifeline[] =>
  settings.lifelines
    .filter(({ id }) => !game.lifelinesOut.includes(id))
    .map(({ id, kind }) => ({ id, kind, used: game.lifelinesUsed.includes(id) }));

// Once the host has been asked, they find out the answer when the contestant
// does: until the reveal, nothing meant for the host gives it away, not even
// with an answer locked in or the contestant walking away.
export const hostAwaitsAnswer = ({ lifelinesUsed, answerRevealed, switchPhase }: QuestionState): boolean =>
  lifelinesUsed.some(({ kind }) => kind === "ask-the-host") && !answerRevealed && switchPhase !== "revealed";

// Double Dip's first answer isn't settled yet, so a wrong one isn't the end.
export const secondAnswerToCome = ({ doubleDip, answerRevealed }: QuestionState): boolean =>
  !!doubleDip && !doubleDip.wrongAnswer && !answerRevealed;

// How games were saved when there was one of each lifeline at most.
interface SavedByKind {
  settings?: { lifelinesAvailable?: Partial<Record<Lifeline, boolean>> };
  game?: {
    lifelines?: Partial<Record<Lifeline, boolean>>;
    lifelinesEnabled?: Partial<Record<Lifeline, boolean>>;
  };
  question?: { lifelinesUsed?: unknown[] };
}

const CLASSIC: readonly Lifeline[] = ["fifty-fifty", "phone-a-friend", "ask-the-audience"];

// The same game, with its lifelines as a list. Each one's id is its kind.
export function lifelinesFromKinds(saved: SavedByKind) {
  const available = saved.settings?.lifelinesAvailable;
  const enabled = saved.game?.lifelinesEnabled;
  const inGame = (kind: Lifeline) => enabled?.[kind] ?? CLASSIC.includes(kind);
  const slots: LifelineSlot[] = LIFELINE_KINDS.filter(
    (kind) => available?.[kind] ?? (CLASSIC.includes(kind) || inGame(kind)),
  ).map((kind) => ({ id: kind, kind, held: kind === "switch-the-question" }));
  return {
    slots,
    used: slots.filter(({ kind }) => saved.game?.lifelines?.[kind] === false).map(({ id }) => id),
    out: slots.filter(({ kind }) => !inGame(kind)).map(({ id }) => id),
    usedThisQuestion: LIFELINE_KINDS.filter((kind) => saved.question?.lifelinesUsed?.includes(kind)).map((kind) => ({
      id: kind as string,
      kind,
    })),
  };
}
