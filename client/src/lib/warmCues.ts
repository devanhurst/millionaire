import type { GameSnapshot } from "@/types";
import { questionCues } from "./rounds";
import { SOUND_CUES } from "./soundCues";

const withPrefix = (...prefixes: string[]) =>
  Object.keys(SOUND_CUES).filter((cue) => prefixes.some((prefix) => cue.startsWith(prefix)));

// The cues worth having decoded and ready right now, so the sound player only
// holds the files the show could reach next instead of all of them:
// - the question on screen and the one after it (lights-down, bed, final
//   answer, correct and wrong);
// - the lifelines while a question is up;
// - the soundboard always, and Fastest Finger until the game proper starts.
export function cuesToWarm(state: GameSnapshot): string[] {
  const cues = new Set<string>(withPrefix("soundboard:"));
  const gameStarted = !!state.question.question || state.game.correctAnswers > 0;
  if (!gameStarted) for (const cue of withPrefix("fastest-finger:")) cues.add(cue);

  const numbers = new Set<number>();
  if (state.question.question) numbers.add(state.question.question.number);
  const next = state.game.over ? undefined : state.questionStack[state.game.correctAnswers];
  if (next) numbers.add(next.number);
  for (const number of numbers) {
    const q = questionCues(state.questionStack, number);
    for (const cue of [q.lightsDown, q.thinkMusic, q.finalAnswer, q.correctAnswer, q.wrongAnswer]) {
      if (cue) cues.add(cue);
    }
  }

  if (state.question.question) {
    for (const cue of withPrefix("lifeline-pings:", "lifelines:")) cues.add(cue);
  }
  return [...cues].filter((cue) => cue in SOUND_CUES);
}
