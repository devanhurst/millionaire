import type { GameSnapshot, Question } from "@/types";

// Where the safety nets fall, by the settings' SafetyNetMode and, when the
// contestant picks the second, their pick.

type LadderSource = Pick<GameSnapshot, "questionStack" | "settings" | "game">;

export const playerChoosesNet = (source: Pick<GameSnapshot, "settings">) =>
  source.settings.safetyNets === "player-choice";

// The stack's first safe haven short of the top.
export function firstSafetyNet(stack: readonly Question[]): Question | undefined {
  return stack.find((question, index) => question.safety && index < stack.length - 1);
}

// The net the contestant picked, if it is one they could have picked: past the
// first net and short of the top.
export function chosenSafetyNet(source: LadderSource): number | null {
  const chosen = source.game.chosenSafetyNet ?? null;
  const first = firstSafetyNet(source.questionStack);
  if (chosen === null || !first) return null;
  return chosen > first.number && chosen < source.questionStack.length ? chosen : null;
}

// The ladder as this game plays it: the stack, with its safe havens as the
// mode has them.
export function playedLadder(source: LadderSource): Question[] {
  const stack = source.questionStack;
  if (!playerChoosesNet(source)) return stack;
  const first = firstSafetyNet(stack)?.number;
  const chosen = chosenSafetyNet(source);
  return stack.map((question, index) => ({
    ...question,
    safety:
      question.number === first || question.number === chosen || (index === stack.length - 1 && question.safety),
  }));
}

// The contestant has still to pick the second net, so where round 2 ends is
// not yet known.
export const safetyNetPending = (source: LadderSource) =>
  playerChoosesNet(source) && !!firstSafetyNet(source.questionStack) && chosenSafetyNet(source) === null;
