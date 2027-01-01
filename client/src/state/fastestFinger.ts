import { toRaw } from "vue";
import type { AudienceMember, FastestFingerQuestion, OptionLetter } from "@/types";
import { OPTION_LETTERS } from "@/types";
import { newId } from "@/lib/ids";
import { FASTEST_FINGER_TIMING, outcome, standings, sweepMs } from "@/lib/fastestFinger";
import { defaultFastestFingerRound } from "./defaults";
import { mutate, state } from "./store";
import { resetRoom, sfx } from "./actions";

// Sound cues of the round, mapped to files in lib/soundCues.ts.
export const FASTEST_FINGER_CUES = {
  // Loops under the host explaining the round.
  rules: "fastest-finger:rules",
  // Plays once as the lights go down and the question goes up.
  question: "fastest-finger:question",
  // Three stabs as the lights swing forward, before the answers appear.
  beats: "fastest-finger:three-beats",
  // While the contestants answer. Plays once, ending with the time.
  think: "fastest-finger:think",
  // The closing sting of the think music on its own, for when time is called early.
  thinkSting: "fastest-finger:think-sting",
  // Loops under the order drawer and the board until the times are revealed,
  // with a sting over it for each answer as it goes in.
  order: "fastest-finger:order",
  orderAnswer: (place: number) => `fastest-finger:order-${place}`,
  // Cuts the order music as the results board lights the correct answers;
  // then a sting for the fastest, a second after their name starts flashing.
  results: "fastest-finger:results",
  winner: "fastest-finger:winner",
};

const ff = () => state.fastestFinger;

let timers: ReturnType<typeof setTimeout>[] = [];
// Between the lights going down and the question going up.
let questionComing = false;
function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
  questionComing = false;
}
const later = (ms: number, run: () => void) => timers.push(setTimeout(run, ms));

// Whether a round is under way, from the rules on.
export const fastestFingerActive = () => ff().phase !== "idle";

export const nextFastestFingerQuestion = (): FastestFingerQuestion | undefined =>
  ff().questions[ff().questionIndex];

// Contestants: who may play. Each round's players are the contestants online
// when its question goes up.
export function setAutoAdmit(autoAdmit: boolean) {
  mutate((draft) => {
    draft.fastestFinger.autoAdmit = autoAdmit;
  });
}

export function admitContestant(id: string) {
  if (ff().contestants.includes(id)) return;
  mutate((draft) => {
    draft.fastestFinger.contestants.push(id);
  });
}

export function removeContestant(id: string) {
  mutate((draft) => {
    draft.fastestFinger.contestants = draft.fastestFinger.contestants.filter((each) => each !== id);
  });
}

export function admitEveryone() {
  mutate((draft) => {
    const { contestants } = draft.fastestFinger;
    for (const member of draft.audience.roster) if (!contestants.includes(member.id)) contestants.push(member.id);
  });
}

export function removeEveryone() {
  mutate((draft) => {
    draft.fastestFinger.contestants = [];
  });
}

// Follows the Hackbox room's members. A member seen for the first time joins
// the roster, and the contestants too while auto-admit is on.
export function syncRoster(members: AudienceMember[]) {
  const roster = state.audience.roster;
  const live = new Map(members.map((member) => [member.id, member]));
  const known = new Set(roster.map((member) => member.id));
  const next = [
    ...roster.map((member) => ({ ...(live.get(member.id) ?? { ...member, online: false }) })),
    ...members.filter((member) => !known.has(member.id)).map((member) => ({ ...member })),
  ];
  if (JSON.stringify(next) === JSON.stringify(roster)) return;
  const newcomers = next.slice(roster.length).map((member) => member.id);
  mutate((draft) => {
    draft.audience.roster = next;
    if (draft.fastestFinger.autoAdmit) {
      const { contestants } = draft.fastestFinger;
      for (const id of newcomers) if (!contestants.includes(id)) contestants.push(id);
    }
  });
}

// Questions and settings.
export function setTimeLimit(seconds: number) {
  mutate((draft) => {
    draft.fastestFinger.timeLimit = Math.max(1, Math.round(seconds));
  });
}

// Picks the question to play next. The host may change their mind right up
// until the question goes up, including while the rules are being explained.
export const canChooseFastestFingerQuestion = () => ["idle", "rules"].includes(ff().phase) && !questionComing;

export function chooseFastestFingerQuestion(index: number) {
  if (!canChooseFastestFingerQuestion() || index < 0 || index >= ff().questions.length) return;
  mutate((draft) => {
    draft.fastestFinger.questionIndex = index;
  });
}

export function loadFastestFingerQuestions(questions: FastestFingerQuestion[]) {
  mutate((draft) => {
    draft.fastestFinger.questions = structuredClone(toRaw(questions));
    draft.fastestFinger.questionIndex = 0;
  });
}

export function updateFastestFingerQuestion(index: number, question: FastestFingerQuestion) {
  mutate((draft) => {
    draft.fastestFinger.questions[index] = structuredClone(toRaw(question));
  });
}

export function addFastestFingerQuestion(question: FastestFingerQuestion) {
  mutate((draft) => {
    draft.fastestFinger.questions.push(structuredClone(toRaw(question)));
  });
}

export function removeFastestFingerQuestion(index: number) {
  mutate((draft) => {
    const ffDraft = draft.fastestFinger;
    ffDraft.questions.splice(index, 1);
    if (index < ffDraft.questionIndex) ffDraft.questionIndex -= 1;
    ffDraft.questionIndex = Math.min(ffDraft.questionIndex, ffDraft.questions.length);
  });
}

// The round, step by step.

// 1. Music under the host explaining the rules.
export function explainFastestFingerRules() {
  if (fastestFingerActive()) return;
  mutate((draft) => {
    resetRoom(draft);
    Object.assign(draft.fastestFinger, defaultFastestFingerRound(), { phase: "rules" });
  });
  sfx({ action: "bed", cue: FASTEST_FINGER_CUES.rules });
}

// 2. The music changes and the lights go down a little; a second later the
// question goes up.
export function showFastestFingerQuestion() {
  const question = nextFastestFingerQuestion();
  if (!question || !["idle", "rules"].includes(ff().phase) || questionComing) return;
  clearTimers();
  questionComing = true;
  mutate((draft) => {
    // Again, as the rules may have been skipped.
    resetRoom(draft);
    draft.presentation.lights = "fastest-finger";
  });
  sfx({ action: "play", cue: FASTEST_FINGER_CUES.question });
  later(FASTEST_FINGER_TIMING.questionAfterLightsMs, () => {
    questionComing = false;
    const online = new Map(
      state.audience.roster.filter((member) => member.online).map((member) => [member.id, member]),
    );
    mutate((draft) => {
      Object.assign(draft.fastestFinger, defaultFastestFingerRound(), {
        phase: "question",
        roundId: newId(),
        question: structuredClone(toRaw(question)),
        players: draft.fastestFinger.contestants
          .filter((id) => online.has(id))
          .map((id) => ({ id, name: online.get(id)!.name })),
      });
    });
  });
}

// 3. Three beats as the lights swing forward towards the viewer, then the
// answers appear, the keypads open and the think music starts.
export function startFastestFingerAnswers() {
  if (ff().phase !== "question" || ff().beatsStartedAt) return;
  const roundId = ff().roundId;
  const stillOn = () => ff().roundId === roundId;
  mutate((draft) => {
    draft.fastestFinger.beatsStartedAt = Date.now();
    draft.presentation.lights = "forward-spin";
    draft.presentation.lightsInstant = false;
  });
  sfx({ action: "play", cue: FASTEST_FINGER_CUES.beats });
  later(FASTEST_FINGER_TIMING.answersAtMs, () => {
    if (!stillOn()) return;
    mutate((draft) => {
      draft.fastestFinger.phase = "answering";
      draft.fastestFinger.answersShownAt = Date.now();
    });
    sfx({ action: "sting", cue: FASTEST_FINGER_CUES.think });
    later(ff().timeLimit * 1000, () => stillOn() && closeFastestFingerAnswers({ early: false }));
  });
}

// 4. Time's up: the lights come back up and the question goes. Closing early
// replaces the think music with its closing sting, which otherwise ends with the time.
export function closeFastestFingerAnswers({ early = true } = {}) {
  if (ff().phase !== "answering") return;
  clearTimers();
  mutate((draft) => {
    draft.fastestFinger.phase = "closed";
    if (
      draft.presentation.lights === "forward" ||
      draft.presentation.lights === "forward-spin" ||
      draft.presentation.lights === "fastest-finger"
    ) {
      draft.presentation.lights = "up";
    }
  });
  if (early) sfx({ action: "play", cue: FASTEST_FINGER_CUES.thinkSting });
}

// A contestant's answer from their phone. `ms` is Hackbox's own timer, from
// the keypad appearing on their phone to Submit, so a slow connection costs
// no one. An answer in flight as time runs out still counts if it was made
// in time.
export function recordFastestFingerAnswer(memberId: string, roundId: string, answer: OptionLetter[], ms: number) {
  const round = ff();
  const inTime = Number.isFinite(ms) && ms >= 0 && ms <= round.timeLimit * 1000;
  const valid =
    answer.length > 0 &&
    answer.length <= OPTION_LETTERS.length &&
    new Set(answer).size === answer.length &&
    answer.every((letter) => OPTION_LETTERS.includes(letter));
  if (
    round.roundId !== roundId ||
    !["answering", "closed"].includes(round.phase) ||
    !round.players.some((player) => player.id === memberId) ||
    round.responses[memberId] ||
    !inTime ||
    !valid
  ) {
    return;
  }
  mutate((draft) => {
    draft.fastestFinger.responses[memberId] = { answer: [...answer], ms: Math.round(ms) };
  });
}

// 5. The order drawer comes in, with music, and the host brings in each
// answer in order, each with its own sting.
export function showFastestFingerOrder() {
  if (ff().phase !== "closed") return;
  mutate((draft) => {
    draft.fastestFinger.phase = "order";
    draft.fastestFinger.revealed = 0;
  });
  sfx({ action: "bed", cue: FASTEST_FINGER_CUES.order });
}

export function revealNextInOrder() {
  const { phase, revealed } = ff();
  if (phase !== "order" || revealed >= OPTION_LETTERS.length) return;
  mutate((draft) => {
    draft.fastestFinger.revealed = revealed + 1;
  });
  sfx({ action: "sting", cue: FASTEST_FINGER_CUES.orderAnswer(revealed + 1) });
}

// 6. Cut to the board of every player's name…
export function showFastestFingerBoard() {
  if (ff().phase !== "order") return;
  mutate((draft) => {
    draft.fastestFinger.phase = "board";
    draft.fastestFinger.revealed = OPTION_LETTERS.length;
  });
}

// …which lights up the correct answers, with their times, from the bottom
// up. Then the fastest name flashes.
export function revealFastestFingerResults() {
  if (ff().phase !== "board") return;
  const roundId = ff().roundId;
  mutate((draft) => {
    draft.fastestFinger.phase = "results";
    draft.fastestFinger.sweepStartedAt = Date.now();
  });
  sfx({ action: "play", cue: FASTEST_FINGER_CUES.results });
  later(sweepMs(ff().players.length) + FASTEST_FINGER_TIMING.winnerAfterSweepMs, () => {
    if (ff().roundId !== roundId) return;
    mutate((draft) => {
      draft.fastestFinger.winnerShown = true;
    });
    if (fastestFingerOutcome().kind !== "winner") return;
    later(FASTEST_FINGER_TIMING.winnerStingAfterFlashMs, () => {
      if (ff().roundId === roundId) sfx({ action: "sting", cue: FASTEST_FINGER_CUES.winner });
    });
  });
}

export function fastestFingerOutcome() {
  const round = ff();
  return outcome(standings(round.players, round.responses, round.question?.order ?? []));
}

// Ends the round. The winner heads for the hot seat, so they play no more
// Fastest Finger. The next round plays the next question.
export function finishFastestFinger() {
  const result = ff().phase === "results" ? fastestFingerOutcome() : null;
  endRound(result?.kind === "winner" ? result.id : null);
}

// Takes the round off air at any point, with no winner.
export function pullFastestFinger() {
  endRound(null);
  sfx({ action: "stop" });
}

// Ends a round left on as the main game takes the room, with no winner. The
// music is the caller's to change.
export function abandonFastestFinger() {
  if (fastestFingerActive() || questionComing) endRound(null);
}

function endRound(winner: string | null) {
  clearTimers();
  const played = !!ff().question;
  mutate((draft) => {
    const round = draft.fastestFinger;
    if (winner) {
      round.contestants = round.contestants.filter((id) => id !== winner);
      round.hotSeat = winner;
      const name = round.players.find((player) => player.id === winner)?.name;
      if (name) draft.game.contestant = name;
    }
    if (played) round.questionIndex = Math.min(round.questionIndex + 1, round.questions.length);
    Object.assign(round, defaultFastestFingerRound());
    if (
      draft.presentation.lights === "fastest-finger" ||
      draft.presentation.lights === "forward" ||
      draft.presentation.lights === "forward-spin"
    ) {
      draft.presentation.lights = "up";
    }
  });
}
