import { toRaw } from "vue";
import type { GameSnapshot, Lifeline, OptionLetter, Question, SfxAction, StackId } from "@/types";
import { OPTION_LETTERS } from "@/types";
import { MAX_LIFELINES, lifelinesInGame, secondAnswerToCome } from "@/lib/lifelines";
import { PHONE_CALL_MS } from "@/graphics/lifelines/usePhoneAFriendClock";
import { newId, newRoomCode } from "@/lib/ids";
import { MAX_HOST_KEY_LENGTH, newHostKey } from "@/lib/graphicLinks";
import { ladderStats } from "@/lib/ladderStats";
import {
  FORMATS,
  formatFor,
  questionCues,
  withFormatSafetyNets,
} from "@/lib/rounds";
import {
  MAX_MILLIONAIRE_TITLE_LENGTH,
  defaultAskTheAudienceState,
  defaultFastestFingerRound,
  defaultGameState,
  defaultPresentationState,
  defaultQuestionState,
  defaultRulesState,
} from "./defaults";
import { ogiOgas } from "@/lib/questionStacks";
import { updateSavedStack } from "@/lib/savedStacks";
import { abandonFastestFinger } from "./fastestFinger";
import { emit, mutate, state } from "./store";

export function sfx(sound: SfxAction) {
  emit({ type: "sfx", ...sound });
}

// The sounds and lights of a question, by its place in its round: see rounds.ts.
const cuesFor = (number: number) => questionCues(state.questionStack, number);

// Only a 15- or 12-question stack can be played: see rounds.ts.
export const stackPlayable = () => !!formatFor(state.questionStack);

export const nextQuestion = (): Question | undefined =>
  state.game.over || !stackPlayable()
    ? undefined
    : state.questionStack[state.game.correctAnswers];

// Whether the next question opens with a lights-down cue that hasn't played yet.
// Round 1's later questions play under the bed its first question started, so
// they get no lights-down cue and no new bed.
export function lightsDownPending(): boolean {
  const question = nextQuestion();
  return (
    !!question &&
    !!cuesFor(question.number).lightsDown &&
    state.presentation.lights === "up"
  );
}

export function lightsDown() {
  const question = nextQuestion();
  if (!question) return;
  const cues = cuesFor(question.number);
  if (!cues.lightsDown) return;
  sfx({ action: "play", cue: cues.lightsDown });
  mutate((draft) => {
    draft.presentation.lights = cues.lights;
    draft.presentation.lightsInstant = false;
    draft.presentation.rules = defaultRulesState();
  });
}

export function fireNextQuestion() {
  const question = nextQuestion();
  if (!question) return;
  mutate((draft) => {
    draft.askTheAudience = defaultAskTheAudienceState();
    draft.question = {
      ...defaultQuestionState(),
      question: structuredClone(toRaw(question)),
    };
    draft.presentation.rules = defaultRulesState();
    draft.presentation.moneyStrap = false;
    draft.presentation.valueShown = false;
    draft.presentation.lifelinesShown = false;
    draft.presentation.totalPrize = null;
    draft.presentation.millionaire = false;
  });
  const { thinkMusic } = cuesFor(question.number);
  if (thinkMusic) sfx({ action: "bed", cue: thinkMusic });
}

// Explain the Rules: an optional flow before question 1's lights-down, under
// its own music. The money tree climbs to the top prize ("you're 15 questions
// away from a million"), then shows each safe haven as though reached.
export const rulesAvailable = () =>
  !state.game.over &&
  !state.question.question &&
  state.game.correctAnswers === 0 &&
  stackPlayable() &&
  state.presentation.lights === "up";

// The safe havens the host names, bottom first. The top prize isn't one.
export const rulesSafeHavens = (): Question[] =>
  state.questionStack.filter(
    (question) =>
      question.safety && question.number < state.questionStack.length,
  );

export function explainTheRules() {
  mutate((draft) => {
    draft.presentation.rules = { ...defaultRulesState(), active: true };
    draft.presentation.moneyTreeVisible = true;
  });
  sfx({ action: "play", cue: "soundboard:explain-the-rules" });
}

export function climbMoneyTree() {
  mutate((draft) => {
    draft.presentation.rules = {
      active: true,
      climbStartedAt: Date.now(),
      safeHaven: null,
    };
  });
}

export function showRulesSafeHaven(number: number) {
  mutate((draft) => {
    draft.presentation.rules = {
      active: true,
      climbStartedAt: null,
      safeHaven: number,
    };
  });
}

// The tree empties again, and the rules carry on.
export function clearRulesTree() {
  mutate((draft) => {
    draft.presentation.rules = {
      active: true,
      climbStartedAt: null,
      safeHaven: null,
    };
  });
}

// Back to the game's own tree, as the rules music fades away.
export const RULES_FADE_MS = 3000;

export function finishRules() {
  mutate((draft) => {
    draft.presentation.rules = defaultRulesState();
  });
  sfx({ action: "fade", ms: RULES_FADE_MS });
}

export function killQuestion() {
  mutate((draft) => {
    draft.question = defaultQuestionState();
    draft.askTheAudience = defaultAskTheAudienceState();
    draft.presentation.moneyStrap = false;
    draft.presentation.valueShown = false;
    draft.presentation.lifelinesShown = false;
    draft.presentation.totalPrize = null;
    draft.presentation.millionaire = false;
  });
}

// Takes an unanswered question off screen, as though it had never been fired;
// it is the next to fire again. Lifelines played on it stay used. Music it
// left behind (a final answer, a lifeline) gives way to the think music.
export const questionPullable = () =>
  !!state.question.question && !state.question.answerRevealed && !state.question.walkedAway;

export function pullQuestion() {
  if (!questionPullable()) return;
  const disturbed = !!state.question.lockedAnswer || state.question.lifelinesUsed.length > 0;
  clearLifelineTimers();
  mutate((draft) => {
    restoreLights(draft);
    draft.presentation.phoneAFriend = { startedAt: null, endedEarly: false };
    draft.presentation.askingHost = false;
  });
  killQuestion();
  if (!disturbed) return;
  sfx({ action: "stop" });
  sfx({ action: "resume-bed" });
}

export function toggleQuestionValue() {
  const { question, answerRevealed, walkedAway } = state.question;
  if (!question || answerRevealed || walkedAway) return;
  mutate((draft) => {
    draft.presentation.valueShown = !draft.presentation.valueShown;
  });
}

// The lifelines the contestant has left, over the answers. Anything that needs
// the answers seen (locking one in, a lifeline, the reveal) also dismisses it.
export function toggleLifelinesShown() {
  const { question, answerRevealed, lockedAnswer, walkedAway } = state.question;
  if (!question || answerRevealed || lockedAnswer || walkedAway || switchingQuestion()) return;
  mutate((draft) => {
    draft.presentation.lifelinesShown = !draft.presentation.lifelinesShown;
  });
}

export function showAnswer(letter: OptionLetter) {
  mutate((draft) => {
    draft.question.answerVisibility[letter] = true;
  });
}

export function showAllAnswers() {
  mutate((draft) => {
    for (const letter of OPTION_LETTERS)
      draft.question.answerVisibility[letter] = true;
  });
}

export function toggleAnswerVisibility(letter: OptionLetter) {
  if (letter === state.question.doubleDip?.wrongAnswer) return;
  mutate((draft) => {
    draft.question.answerVisibility[letter] =
      !draft.question.answerVisibility[letter];
  });
}

export function lockAnswer(letter: OptionLetter) {
  const { doubleDip } = state.question;
  if (state.question.answerRevealed || lifelineHolding() || letter === doubleDip?.wrongAnswer) return;
  mutate((draft) => {
    draft.question.lockedAnswer = letter;
    draft.presentation.lifelinesShown = false;
  });
  // After walking away the host can still sample the guess, in silence.
  if (state.question.walkedAway) return;
  if (doubleDip) {
    sfx({ action: "play", cue: `lifelines:double-dip:${doubleDip.wrongAnswer ? "second" : "first"}-final` });
    return;
  }
  const { finalAnswer } = cuesFor(state.question.question?.number ?? 1);
  if (finalAnswer) sfx({ action: "play", cue: finalAnswer });
}

// The contestant changes their mind: the lock comes off and the think music
// starts again. Round 1's later questions never left their shared bed.
export function unlockAnswer() {
  const { answerRevealed, walkedAway, lockedAnswer, question } = state.question;
  if (!question || !lockedAnswer || answerRevealed) return;
  mutate((draft) => {
    draft.question.lockedAnswer = null;
  });
  if (walkedAway) return;
  if (state.question.doubleDip) {
    doubleDipBed({ opening: false });
    return;
  }
  const { finalAnswer, thinkMusic } = cuesFor(question.number);
  if (finalAnswer && thinkMusic) sfx({ action: "bed", cue: thinkMusic });
}

// The contestant takes the money: the lights come up and the music fades. The
// host can still lock in a sampled guess, then reveals the answer with no sound.
export const WALK_AWAY_FADE_MS = 3000;

export function walkAway() {
  // Playing Double Dip commits the contestant to answering.
  const { question, answerRevealed, lockedAnswer, walkedAway, doubleDip } = state.question;
  if (!question || answerRevealed || lockedAnswer || walkedAway || doubleDip || lifelineHolding()) return;
  mutate((draft) => {
    draft.question.walkedAway = true;
    draft.presentation.valueShown = false;
    draft.presentation.lifelinesShown = false;
    draft.presentation.lights = "up";
  });
  sfx({ action: "fade", ms: WALK_AWAY_FADE_MS });
}

// What the contestant leaves with once the game ends short of the top prize:
// all they've banked after walking away, the last safe haven after a wrong answer.
export function prizeMoney(): number {
  const stats = ladderStats(state.questionStack, state.game.correctAnswers);
  return state.question.lockedAnswer && !state.question.walkedAway
    ? stats.guaranteed
    : stats.banked;
}

export function showTotalPrize() {
  if (!state.question.answerRevealed) return;
  const amount = prizeMoney();
  mutate((draft) => {
    draft.presentation.moneyStrap = false;
    draft.presentation.totalPrize = amount;
  });
}

export function revealCorrectAnswer() {
  const question = state.question.question;
  if (!question || lifelineHolding()) return;
  const { lockedAnswer } = state.question;
  if (secondAnswerToCome(state.question) && lockedAnswer && lockedAnswer !== question.correctAnswer) {
    dropFirstAnswer(lockedAnswer);
    return;
  }
  const walked = state.question.walkedAway || !state.question.lockedAnswer;
  // A sampled guess after walking away never counts.
  const isCorrect =
    !walked && state.question.lockedAnswer === question.correctAnswer;
  const { number } = question;
  const isLast = number >= state.questionStack.length;
  const cues = cuesFor(number);

  // A wrong answer or a walk-away (revealing with nothing locked) ends the
  // game, and so does winning the last question.
  mutate((draft) => {
    draft.question.answerRevealed = true;
    draft.presentation.valueShown = false;
    draft.presentation.lifelinesShown = false;
    // Nothing locked in is a walk-away, even without the Walk away button.
    if (walked) draft.question.walkedAway = true;
    // Round 1's lights go down on question 1 and stay down through its correct
    // answers; they come up on its safe haven question or any wrong answer.
    if (!(isCorrect && cues.lightsStayDownIfCorrect))
      draft.presentation.lights = "up";
    if (isCorrect) draft.game.correctAnswers += 1;
    if (!isCorrect || isLast) draft.game.over = true;
  });

  if (isCorrect) {
    // Double Dip's music took the place of the bed round 1's questions share,
    // so the bed comes back for the next one.
    const bedAction = state.question.doubleDip ? "resume-bed" : "sting";
    sfx({
      action: cues.correctIsSting ? bedAction : "play",
      cue: cues.correctAnswer,
    });
    const stillShowing = () =>
      state.question.question?.number === number &&
      state.question.answerRevealed;
    // The answer flashes green first; then the money strap takes the
    // question's place, or for the top prize the millionaire strap does.
    setTimeout(() => {
      if (!stillShowing()) return;
      mutate((draft) => {
        if (isLast) draft.presentation.millionaire = true;
        else draft.presentation.moneyStrap = true;
      });
    }, 1000);
    // The win's lights and confetti start at once, with the reveal, rather
    // than waiting for the stage lights to come up.
    if (isLast)
      mutate((draft) => (draft.presentation.confettiStartedAt = Date.now()));
  } else if (!walked) {
    sfx({ action: "play", cue: cues.wrongAnswer });
  }
}

function spendLifeline(draft: GameSnapshot, id: string) {
  const slot = draft.settings.lifelines.find((each) => each.id === id);
  if (!slot) return;
  draft.game.lifelinesUsed.push(id);
  draft.question.lifelinesUsed.push({ id, kind: slot.kind });
}

export const lifelineUsedThisQuestion = (kind: Lifeline) =>
  state.question.lifelinesUsed.some((used) => used.kind === kind);

// Once to a question, and only with all four answers up to take two from. A
// switched question is a new one, so it can have a 50:50 of its own.
export const fiftyFiftyReady = () =>
  !lifelineUsedThisQuestion("fifty-fifty") &&
  OPTION_LETTERS.every((letter) => state.question.answerVisibility[letter]);

// One call or vote at a time: with more than one of the lifeline, the next
// waits until the last is over.
export function phoneCallOpen() {
  const { startedAt, endedEarly } = state.presentation.phoneAFriend;
  return (
    lifelineUsedThisQuestion("phone-a-friend") &&
    !endedEarly &&
    (startedAt === null || Date.now() - startedAt < PHONE_CALL_MS)
  );
}

export const voteOpen = () =>
  lifelineUsedThisQuestion("ask-the-audience") && !state.askTheAudience.resultsRevealed;

export function useFiftyFifty(id: string) {
  const question = state.question.question;
  if (!question || !fiftyFiftyReady()) return;
  let kept = question.fiftyFifty;
  if (!kept) {
    const wrong = OPTION_LETTERS.filter(
      (letter) => letter !== question.correctAnswer,
    );
    kept = wrong[Math.floor(Math.random() * wrong.length)];
  }
  mutate((draft) => {
    draft.question.answerVisibility = {
      A: false,
      B: false,
      C: false,
      D: false,
      [kept]: true,
      [question.correctAnswer]: true,
    };
    spendLifeline(draft, id);
    draft.presentation.lifelinesShown = false;
  });
  sfx({ action: "sting", cue: "lifelines:fifty-fifty" });
}

export function usePhoneAFriend(id: string) {
  if (phoneCallOpen()) return;
  clearPhoneAFriendTimers();
  mutate((draft) => {
    spendLifeline(draft, id);
    draft.presentation.valueShown = false;
    draft.presentation.lifelinesShown = false;
    // A fresh call, even if the lifeline was given back after an earlier one.
    draft.presentation.phoneAFriend = { startedAt: null, endedEarly: false };
  });
  sfx({ action: "play", cue: "lifelines:phone-a-friend:prelude" });
}

export function useAskTheAudience(id: string) {
  if (voteOpen()) return;
  // A Fastest Finger round left on would keep the phones from the vote.
  abandonFastestFinger();
  mutate((draft) => {
    resetRoom(draft);
    spendLifeline(draft, id);
    draft.presentation.valueShown = false;
    draft.presentation.lifelinesShown = false;
    // A fresh vote, even if there has been one on this question.
    draft.askTheAudience = {
      ...defaultAskTheAudienceState(),
      lightsRestore: draft.askTheAudience.lightsRestore,
      roomCodeRevealed: true,
    };
    // Swing the lights to horizontal pointing forward (not spinning yet) until
    // voting opens; remember where they were so revealResults can return them.
    if (
      draft.presentation.lights !== "up" &&
      draft.presentation.lights !== "forward" &&
      draft.presentation.lights !== "forward-spin"
    ) {
      draft.askTheAudience.lightsRestore = draft.presentation.lights;
    }
    draft.presentation.lights = "forward";
    draft.presentation.lightsInstant = false;
  });
  sfx({ action: "play", cue: "lifelines:ask-the-audience:prelude" });
}

// Switch the Question: the alternate at the same place in the fallback stack
// replaces the question on screen. None when there is no fallback stack, or
// its question there is no use.
export function alternateQuestion(): Question | undefined {
  const number = state.question.question?.number;
  if (!number || alternateProblem(number - 1)) return undefined;
  return state.fallbackStack[number - 1];
}

// Why a place in the fallback stack couldn't be switched to, if it couldn't.
export function alternateProblem(index: number): "blank" | "same" | null {
  const text = state.fallbackStack[index]?.text.trim();
  if (!text) return "blank";
  return text === state.questionStack[index]?.text.trim() ? "same" : null;
}

// The places still to be played that Switch the Question couldn't use.
export const alternatesMissing = (): number =>
  state.questionStack.filter((_, index) => index >= state.game.correctAnswers && alternateProblem(index)).length;

// The lifeline has been played and the old question is still up: nothing can
// be locked in, and no other lifeline played, until the new one is in.
export const switchingQuestion = () =>
  state.question.switchPhase === "placed" || state.question.switchPhase === "revealed";

export function useSwitchTheQuestion(id: string) {
  if (!alternateQuestion() || state.question.switchPhase || lifelineHolding()) return;
  // A call or a vote still under way goes with the old question.
  clearLifelineTimers();
  mutate((draft) => {
    spendLifeline(draft, id);
    draft.question.switchPhase = "placed";
    draft.presentation.lifelinesShown = false;
    draft.presentation.phoneAFriend = { startedAt: null, endedEarly: true };
    restoreLights(draft);
    draft.askTheAudience = defaultAskTheAudienceState();
  });
  // A tock, then a bed under the host and contestant until the new question is
  // in. However long they talk, the tock plays once.
  sfx({ action: "play", cue: "lifelines:switch-the-question:start", loopFrom: 2 });
}

// What the old question's answer was, now that it no longer counts.
export function revealSwitchedAnswer() {
  const question = state.question.question;
  if (!question || state.question.switchPhase !== "placed") return;
  mutate((draft) => {
    draft.question.switchPhase = "revealed";
    draft.question.answerVisibility[question.correctAnswer] = true;
  });
  sfx({ action: "sting", cue: "lifelines:switch-the-question:reveal" });
}

// The alternate comes in with its answers hidden, at the old question's place
// on the ladder and so for its value, whatever the fallback stack says.
export function switchQuestion() {
  const alternate = alternateQuestion();
  const current = state.question.question;
  if (!alternate || !current || state.question.switchPhase !== "revealed") return;
  const { number, value, safety } = current;
  const lifelinesUsed = state.question.lifelinesUsed.filter(({ kind }) => kind === "switch-the-question").map((used) => ({ ...used }));
  mutate((draft) => {
    draft.question = {
      ...defaultQuestionState(),
      question: { ...structuredClone(toRaw(alternate)), number, value, safety },
      lifelinesUsed,
      switchPhase: "switched",
    };
  });
  // The whoosh of the flip, as the think music comes back.
  sfx({ action: "resume-bed", cue: "lifelines:switch-the-question:new-question" });
}

// Ask the Host: the host helps the contestant under a bed, lit by the ring of
// lights, until they give their own final answer.
const ASK_THE_HOST = "lifelines:ask-the-host:start";
// The file is the opening hit, then one pass of the bed (52.55 s) and a second
// of the next, so the last second is the same music as the one from here.
// It is a constant 192 kb/s, as browsers can only seek that precisely.
const ASK_THE_HOST_LOOP_FROM = 9.89;

// Ask the Host and Double Dip take over from a call to a friend, but a vote has
// to be finished first.
export const voteFinished = () => {
  const { voting, roomCodeRevealed } = state.askTheAudience;
  return !voting && !roomCodeRevealed;
};

export function useAskTheHost(id: string) {
  if (!state.question.question || lifelineHolding() || !voteFinished()) return;
  clearLifelineTimers();
  mutate((draft) => {
    spendLifeline(draft, id);
    draft.presentation.lifelinesShown = false;
    draft.presentation.phoneAFriend = { startedAt: null, endedEarly: true };
    draft.presentation.askingHost = true;
  });
  sfx({ action: "play", cue: ASK_THE_HOST, loopFrom: ASK_THE_HOST_LOOP_FROM });
}

// The host has given their final answer: the lights go off them, and the think
// music comes back under the dismissal.
export function endAskTheHost() {
  if (!state.presentation.askingHost) return;
  mutate((draft) => {
    draft.presentation.askingHost = false;
  });
  sfx({ action: "resume-bed", cue: "lifelines:ask-the-host:end" });
}

// Played by mistake: the question carries on, with no dismissal.
function cancelAskTheHost() {
  if (!state.presentation.askingHost) return;
  mutate((draft) => {
    draft.presentation.askingHost = false;
  });
  sfx({ action: "stop" });
  sfx({ action: "resume-bed" });
}

// Double Dip: two answers at the question, under music of its own until the
// last of them is settled. Playing it is as good as a final answer: no giving it
// back, no walking away and no other lifeline.
//
// Each bed's file is its opening, then three passes of the bed and a second of
// the next, so the last second is the same music as the one from `loopFrom`.
// They are a constant 192 kb/s, as browsers can only seek that precisely.
const DOUBLE_DIP_BEDS = {
  first: { cue: "lifelines:double-dip:start", loopFrom: 21 },
  second: { cue: "lifelines:double-dip:first-wrong", loopFrom: 22.5 },
};

// The bed for the answer to come. Coming back to it after an answer is unlocked
// skips its opening, which for the second is the sound of the wrong answer.
function doubleDipBed({ opening }: { opening: boolean }) {
  const { cue, loopFrom } = DOUBLE_DIP_BEDS[state.question.doubleDip?.wrongAnswer ? "second" : "first"];
  sfx({ action: "play", cue, loopFrom, ...(opening ? {} : { from: loopFrom }) });
}

export function useDoubleDip(id: string) {
  const { question, answerRevealed, lockedAnswer, walkedAway, doubleDip } = state.question;
  if (!question || answerRevealed || lockedAnswer || walkedAway || doubleDip || lifelineHolding() || !voteFinished()) return;
  clearLifelineTimers();
  mutate((draft) => {
    spendLifeline(draft, id);
    draft.question.doubleDip = { wrongAnswer: null };
    draft.presentation.lifelinesShown = false;
    draft.presentation.phoneAFriend = { startedAt: null, endedEarly: true };
  });
  doubleDipBed({ opening: true });
}

// The first answer was wrong: it goes dark, and the contestant answers again.
function dropFirstAnswer(letter: OptionLetter) {
  mutate((draft) => {
    draft.question.doubleDip = { wrongAnswer: letter };
    draft.question.answerVisibility[letter] = false;
    draft.question.lockedAnswer = null;
  });
  doubleDipBed({ opening: true });
}

// A lifeline has the floor: nothing can be locked in, and no other lifeline
// played, until it is over.
export const lifelineHolding = () => switchingQuestion() || state.presentation.askingHost;

// The voting timer's music starts a little after the vote opens.
let votingTimer: ReturnType<typeof setTimeout> | undefined;

function clearPhoneAFriendTimers() {
  phoneAFriendTimers.forEach(clearTimeout);
  phoneAFriendTimers = [];
}

function clearLifelineTimers() {
  clearPhoneAFriendTimers();
  clearTimeout(votingTimer);
}

// Gives every phone in the room a clean start, as Ask the Audience is used or
// Fastest Finger is played: no vote left over, and no one kept on the hot seat,
// as whoever won it may have chosen not to play. Results already revealed stay,
// off screen, so that question's lifeline still counts as finished.
export function resetRoom(draft: GameSnapshot) {
  clearTimeout(votingTimer);
  Object.assign(draft.askTheAudience, {
    roomCodeRevealed: false,
    graphRevealed: false,
    voting: false,
    voteId: null,
    votes: {},
  });
  draft.fastestFinger.hotSeat = null;
}

export function startVoting() {
  mutate((draft) => {
    resetRoom(draft);
    Object.assign(draft.askTheAudience, {
      voting: true,
      voteId: newId(),
      votes: {},
      results: { A: 0, B: 0, C: 0, D: 0 },
      graphRevealed: true,
      resultsRevealed: false,
    });
    draft.presentation.lights = "forward-spin";
    draft.presentation.lightsInstant = false;
  });
  votingTimer = setTimeout(
    () => sfx({ action: "play", cue: "lifelines:ask-the-audience:timer" }),
    2000,
  );
}

export function recordVote(
  voterId: string,
  voteId: string,
  answer: OptionLetter,
) {
  const ata = state.askTheAudience;
  if (
    !ata.voting ||
    ata.voteId !== voteId ||
    ata.votes[voterId] ||
    !OPTION_LETTERS.includes(answer)
  ) {
    return;
  }
  mutate((draft) => {
    draft.askTheAudience.votes[voterId] = answer;
  });
}

export function tallyVotes(votes: Record<string, OptionLetter>) {
  const counts = { A: 0, B: 0, C: 0, D: 0 };
  for (const answer of Object.values(votes)) counts[answer] += 1;
  return counts;
}

export function voteShares(
  counts: Record<OptionLetter, number>,
): Record<OptionLetter, number> {
  const total = OPTION_LETTERS.reduce((sum, letter) => sum + counts[letter], 0);
  if (!total) return { A: 0, B: 0, C: 0, D: 0 };
  // Largest-remainder rounding to whole percents so the displayed values always total 100%.
  const exact = OPTION_LETTERS.map((letter) => (counts[letter] / total) * 100);
  const whole = exact.map(Math.floor);
  let leftover = 100 - whole.reduce((sum, n) => sum + n, 0);
  const byRemainder = exact
    .map((value, i) => ({ i, rem: value - whole[i] }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (const { i } of byRemainder) {
    if (leftover <= 0) break;
    whole[i] += 1;
    leftover -= 1;
  }
  const result = {} as Record<OptionLetter, number>;
  OPTION_LETTERS.forEach((letter, i) => (result[letter] = whole[i] / 100));
  return result;
}

// Takes the lights back to where they were before Ask the Audience.
function restoreLights(draft: GameSnapshot) {
  const ata = draft.askTheAudience;
  // Rounds 1–2 share the same four lamps, so they swing straight back down
  // into position; round 3 uses the finale rig, so it fades back in at rest.
  if (ata.lightsRestore) {
    draft.presentation.lights = ata.lightsRestore;
    draft.presentation.lightsInstant = ata.lightsRestore === "round-3";
    ata.lightsRestore = null;
  } else if (
    draft.presentation.lights === "forward" ||
    draft.presentation.lights === "forward-spin"
  ) {
    draft.presentation.lights = "up";
    draft.presentation.lightsInstant = false;
  }
}

export function revealResults(manualCounts?: Record<OptionLetter, number>) {
  mutate((draft) => {
    const ata = draft.askTheAudience;
    ata.voting = false;
    ata.results = voteShares(manualCounts ?? tallyVotes(ata.votes));
    ata.resultsRevealed = true;
    ata.roomCodeRevealed = false;
    restoreLights(draft);
  });
  sfx({ action: "resume-bed", cue: "lifelines:ask-the-audience:reveal" });
}

export function hideAudienceGraphics() {
  mutate((draft) => {
    draft.askTheAudience.graphRevealed = false;
    draft.askTheAudience.roomCodeRevealed = false;
  });
}

export function showAudienceGraph() {
  mutate((draft) => {
    draft.askTheAudience.graphRevealed = true;
  });
}

let phoneAFriendTimers: ReturnType<typeof setTimeout>[] = [];

export function startPhoneAFriendCountdown() {
  phoneAFriendTimers.forEach(clearTimeout);
  mutate((draft) => {
    draft.presentation.phoneAFriend = {
      startedAt: Date.now(),
      endedEarly: false,
    };
  });
  phoneAFriendTimers = [
    setTimeout(
      () => sfx({ action: "play", cue: "lifelines:phone-a-friend:countdown" }),
      1000,
    ),
    setTimeout(() => sfx({ action: "resume-bed" }), 31000),
    // The clock has gone, and the next call can be made.
    setTimeout(() => mutate((draft) => (draft.presentation.phoneAFriend.endedEarly = true)), PHONE_CALL_MS),
  ];
}

export function endPhoneAFriendEarly() {
  phoneAFriendTimers.forEach(clearTimeout);
  phoneAFriendTimers = [];
  mutate((draft) => {
    draft.presentation.phoneAFriend.endedEarly = true;
  });
  sfx({ action: "resume-bed", cue: "lifelines:phone-a-friend:end-early" });
}

export function setCorrectAnswers(count: number) {
  mutate((draft) => {
    draft.game.correctAnswers = count;
    draft.game.over = false;
  });
}

export function setContestant(name: string) {
  mutate((draft) => {
    draft.game.contestant = name;
  });
}

// Whether this is the one being played, of its kind: the last on this question.
const inPlay = (id: string, kind: Lifeline) =>
  state.question.lifelinesUsed.filter((used) => used.kind === kind).at(-1)?.id === id;

function cancelLifeline(id: string) {
  if (inPlay(id, "switch-the-question")) cancelSwitch();
  if (inPlay(id, "ask-the-host")) cancelAskTheHost();
}

// Playing Double Dip is as good as a final answer: it can't be given back while
// its question is being answered.
export const lifelineCommitted = (id: string) =>
  !!state.question.doubleDip && !state.question.answerRevealed && inPlay(id, "double-dip");

export function toggleLifeline(id: string) {
  if (lifelineCommitted(id)) return;
  const used = state.game.lifelinesUsed.includes(id);
  if (used) cancelLifeline(id);
  mutate((draft) => {
    if (!used) {
      draft.game.lifelinesUsed.push(id);
      return;
    }
    draft.game.lifelinesUsed = draft.game.lifelinesUsed.filter((each) => each !== id);
    // Giving a lifeline back mid-question lets it be played again. 50:50 stays
    // marked, as its eliminated answers are already off the board.
    draft.question.lifelinesUsed = toRaw(draft.question.lifelinesUsed).filter(
      (each) => each.id !== id || each.kind === "fifty-fifty",
    );
  });
}

// Played by mistake: the logo comes off and the question carries on. Once the
// new question is in, there is no going back.
function cancelSwitch() {
  if (!switchingQuestion()) return;
  mutate((draft) => {
    draft.question.switchPhase = null;
  });
  sfx({ action: "stop" });
  sfx({ action: "resume-bed" });
}

// The show's lifelines: which, how many and in what order is all up to the host.
// One added before a game is in from its start, unless it's held; one added
// during a game joins it only when the host says so.
export function addLifeline(kind: Lifeline) {
  if (state.settings.lifelines.length >= MAX_LIFELINES) return;
  const id = newId();
  const underWay = gameUnderWay();
  mutate((draft) => {
    draft.settings.lifelines.push({ id, kind, held: false });
    if (underWay) draft.game.lifelinesOut.push(id);
  });
}

// It leaves the game too.
export function removeLifeline(id: string) {
  cancelLifeline(id);
  mutate((draft) => {
    draft.settings.lifelines = toRaw(draft.settings.lifelines).filter((slot) => slot.id !== id);
    draft.game.lifelinesUsed = draft.game.lifelinesUsed.filter((each) => each !== id);
    draft.game.lifelinesOut = draft.game.lifelinesOut.filter((each) => each !== id);
  });
}

export function moveLifeline(id: string, offset: number) {
  const from = state.settings.lifelines.findIndex((slot) => slot.id === id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= state.settings.lifelines.length) return;
  mutate((draft) => {
    const [slot] = draft.settings.lifelines.splice(from, 1);
    draft.settings.lifelines.splice(to, 0, slot);
  });
}

// Whether games start without it. One under way carries on as it is.
export function setLifelineHeld(id: string, held: boolean) {
  const underWay = gameUnderWay();
  mutate((draft) => {
    const slot = draft.settings.lifelines.find((each) => each.id === id);
    if (!slot) return;
    slot.held = held;
    if (!underWay) draft.game.lifelinesOut = heldLifelines(draft);
  });
}

const heldLifelines = (draft: GameSnapshot) =>
  draft.settings.lifelines.filter(({ held }) => held).map(({ id }) => id);

// Puts a lifeline in the game or takes it out, at any point. One that joins
// flashes on the money tree once it has settled in beside the others.
const LIFELINE_JOIN_MS = 1000;

const lifelineInGame = (id: string) => lifelinesInGame(state).find((lifeline) => lifeline.id === id);

export function setLifelineEnabled(id: string, enabled: boolean) {
  if (!!lifelineInGame(id) === enabled) return;
  if (!enabled) cancelLifeline(id);
  mutate((draft) => {
    draft.game.lifelinesOut = draft.game.lifelinesOut.filter((each) => each !== id);
    if (!enabled) draft.game.lifelinesOut.push(id);
  });
  if (!enabled) return;
  setTimeout(() => {
    if (lifelineInGame(id)?.used === false) pingLifeline(id);
  }, LIFELINE_JOIN_MS);
}

// The pings rise in pitch along the lifelines in the game, in the order the
// money tree shows them, with no step missing for one that isn't in it.
export function pingLifeline(id: string) {
  const place = lifelinesInGame(state).findIndex((lifeline) => lifeline.id === id) + 1;
  if (!place) return;
  emit({ type: "ping-lifeline", id });
  sfx({ action: "sting", cue: `lifeline-pings:${place}` });
}

export function toggleMoneyTree() {
  mutate((draft) => {
    draft.presentation.moneyTreeVisible = !draft.presentation.moneyTreeVisible;
  });
}

export function setCurrencySymbol(symbol: string) {
  mutate((draft) => {
    draft.settings.currencySymbol = symbol;
  });
}

const EMOJI_PATTERN =
  /[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Emoji_Modifier}\p{Regional_Indicator}\u200d\u20e3\ufe0e\ufe0f]/gu;

export function sanitizeMillionaireTitle(title: string): string {
  return [...title.replace(EMOJI_PATTERN, "").toUpperCase()]
    .slice(0, MAX_MILLIONAIRE_TITLE_LENGTH)
    .join("");
}

export function setMillionaireTitle(title: string) {
  mutate((draft) => {
    draft.settings.millionaireTitle = sanitizeMillionaireTitle(title);
  });
}

export function setVolume(volume: number) {
  mutate((draft) => {
    draft.settings.volume = Math.min(1, Math.max(0, volume));
  });
}

// Whether starting over would lose anything: loading a stack or changing the
// format does, so the control page asks first.
export const gameUnderWay = () =>
  state.game.over ||
  state.game.correctAnswers > 0 ||
  !!state.question.question ||
  state.presentation.lights !== "up" ||
  state.presentation.rules.active;

function resetGame(draft: GameSnapshot) {
  // The contestant stays: a new game is usually theirs until the next
  // Fastest Finger winner takes the seat.
  draft.game = {
    ...defaultGameState(),
    lifelinesOut: heldLifelines(draft),
    contestant: draft.game.contestant,
  };
  draft.question = defaultQuestionState();
  draft.askTheAudience = defaultAskTheAudienceState();
  draft.presentation = {
    ...defaultPresentationState(),
    moneyTreeVisible: draft.presentation.moneyTreeVisible,
  };
}

// Starts a new game with the stack, unless none is under way: then whatever
// has been set up for the coming one, and any music playing, stays.
export function loadQuestionStack(stack: Question[], name = state.questionStackName, savedId: string | null = null) {
  const underWay = gameUnderWay();
  if (underWay) clearLifelineTimers();
  mutate((draft) => {
    draft.questionStackName = name;
    draft.questionStackSavedId = savedId;
    draft.questionStack = renumber(structuredClone(toRaw(stack)));
    // The alternates go by place, so they only fit a stack of the same length.
    if (draft.fallbackStack.length !== stack.length) {
      draft.fallbackStack = [];
      draft.fallbackStackName = "";
      draft.fallbackStackSavedId = null;
    }
    if (underWay) resetGame(draft);
  });
  if (underWay) sfx({ action: "stop" });
}

// The stack Switch the Question draws on. It must have a question for each in
// the main stack; returns whether it was accepted. The game carries on.
export function setFallbackStack(stack: Question[], name = "", savedId: string | null = null): boolean {
  if (stack.length !== state.questionStack.length) return false;
  mutate((draft) => {
    draft.fallbackStack = renumber(structuredClone(toRaw(stack)));
    draft.fallbackStackName = name;
    draft.fallbackStackSavedId = savedId;
  });
  return true;
}

export function clearFallbackStack() {
  mutate((draft) => {
    draft.fallbackStack = [];
    draft.fallbackStackName = "";
    draft.fallbackStackSavedId = null;
  });
}

// Editing the stack. A question's number is its place in the stack, which
// the sound cues and the ladder go by, so every change renumbers. The safety
// nets follow the stack's length, so every change puts them back in place.
function renumber(stack: Question[]): Question[] {
  stack.forEach((question, index) => (question.number = index + 1));
  return withFormatSafetyNets(stack);
}

// Carries an edit through to the saved stack being played, if it is one. When
// it can't be, the game's copy is no longer the saved one.
function keepSaved(stack: StackId) {
  const id = state[`${stack}SavedId`];
  if (id && !updateSavedStack(id, state[stack])) mutate((draft) => (draft[`${stack}SavedId`] = null));
}

// Blank questions for the whole ladder, keeping its values, to write a stack in
// the app. The classic ladder's values when there is none to go by.
export const blankStack = (): Question[] =>
  renumber((stackPlayable() ? state.questionStack : ogiOgas).map(({ value }) => blankQuestion(value)));

// What there is to edit in a stack: when nothing is loaded, blank questions,
// which only become its own once one is written.
export const editableStack = (stack: StackId): Question[] => (state[stack].length ? state[stack] : blankStack());

export function updateQuestion(index: number, question: Question, stack: StackId = "questionStack") {
  const blanks = state[stack].length ? null : blankStack();
  mutate((draft) => {
    if (blanks) draft[stack] = blanks;
    const edited = { ...structuredClone(toRaw(question)), number: index + 1 };
    draft[stack][index] = edited;
    renumber(draft[stack]);
    // A fix to the question on screen shows straight away.
    const onScreen = draft.question.question;
    if (onScreen?.number !== edited.number) return;
    // After a switch the question on screen is the alternate, which has the
    // current stack's value.
    const source = draft.question.switchPhase === "switched" ? "fallbackStack" : "questionStack";
    const value = draft.questionStack[index].value;
    if (source === stack) draft.question.question = { ...structuredClone(edited), value };
    else onScreen.value = value;
  });
  keepSaved(stack);
}

// Changes just a question's value, e.g. from the ladder, without the editor.
export function setQuestionValue(index: number, value: number) {
  if (!Number.isFinite(value) || value < 0 || !state.questionStack[index])
    return;
  mutate((draft) => {
    draft.questionStack[index].value = value;
    const onScreen = draft.question.question;
    if (onScreen && onScreen.number === index + 1) onScreen.value = value;
  });
  keepSaved("questionStack");
}

export function blankQuestion(value: number): Question {
  return {
    number: 0,
    value,
    safety: false,
    text: "",
    answers: { A: "", B: "", C: "", D: "" },
    correctAnswer: "A",
    fiftyFifty: "",
    questionNote: "",
    answerNote: "",
  };
}

// Switches between the 15- and 12-question formats, and starts a new game.
// Round 1 is what changes: going to 12 removes questions 2–4, keeping its first
// question and its safety net; going to 15 adds blank questions after question
// 1, with values spread between question 1's and the safety net's.
// The fallback stack is cut or filled out the same way, to stay in step.
// Saved stacks keep the questions they had: the game's are no longer theirs.
export function setFormat(length: number) {
  if (
    state.questionStack.length === length ||
    !FORMATS.some((format) => format.length === length)
  )
    return;
  const fallback = state.fallbackStack.length ? resized(state.fallbackStack, length) : [];
  const fallbackName = state.fallbackStackName;
  loadQuestionStack(resized(state.questionStack, length));
  if (fallback.length) setFallbackStack(fallback, fallbackName);
}

function resized(from: Question[], length: number): Question[] {
  const stack = structuredClone(toRaw(from));
  if (stack.length > length) stack.splice(1, stack.length - length);
  const missing = length - stack.length;
  if (missing > 0) {
    const low = stack[0]?.value ?? 0;
    const high = stack[1]?.value ?? low;
    const step = (high - low) / (missing + 1);
    const blanks = Array.from({ length: missing }, (_, k) =>
      blankQuestion(Math.round((low + step * (k + 1)) * 100) / 100),
    );
    stack.splice(Math.min(1, stack.length), 0, ...blanks);
  }
  return stack;
}

// Moves a question up or down the ladder. The ladder's values and safe
// havens stay where they are; only the questions trade places.
export function moveQuestion(index: number, offset: number, id: StackId = "questionStack") {
  const target = index + offset;
  if (target < 0 || target >= state[id].length) return;
  mutate((draft) => {
    const stack = draft[id];
    const levels = stack.map(({ value, safety }) => ({ value, safety }));
    const [question] = stack.splice(index, 1);
    stack.splice(target, 0, question);
    stack.forEach((each, at) => Object.assign(each, levels[at]));
    renumber(stack);
  });
  keepSaved(id);
}

export function newGame() {
  clearLifelineTimers();
  mutate((draft) => {
    resetGame(draft);
    Object.assign(draft.fastestFinger, defaultFastestFingerRound());
  });
  sfx({ action: "stop" });
}

// Remote displays, through the relay.
export function goOnline() {
  mutate((draft) => {
    draft.room.code ??= newRoomCode();
    draft.room.hostKey ??= newHostKey();
    draft.room.online = true;
  });
}

export function goOffline() {
  mutate((draft) => {
    Object.assign(draft.room, {
      online: false,
      status: "offline",
      error: null,
      presence: { displays: 0 },
    });
  });
}

// The host screen's key. Blank or over-long keys are refused; returns whether
// the key was accepted.
export function setHostKey(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed || trimmed.length > MAX_HOST_KEY_LENGTH) return false;
  mutate((draft) => {
    draft.room.hostKey = trimmed;
  });
  return true;
}

export function randomizeHostKey() {
  mutate((draft) => {
    draft.room.hostKey = newHostKey();
  });
}

// The audience's Hackbox room. Its code is kept, so reopening returns to the
// same room while Hackbox keeps it (24 hours).
export function openAudience() {
  mutate((draft) => {
    Object.assign(draft.audience, { online: true, error: null });
  });
}

export function closeAudience() {
  mutate((draft) => {
    Object.assign(draft.audience, {
      online: false,
      status: "offline",
      error: null,
      members: 0,
    });
    draft.audience.roster = draft.audience.roster.map((member) => ({
      ...member,
      online: false,
    }));
  });
}

// A new room has new members, so the old room's roster and Fastest Finger
// contestants go with it.
export function newAudienceRoom() {
  mutate((draft) => {
    draft.audience.code = null;
    draft.audience.roster = [];
    draft.fastestFinger.contestants = [];
    draft.fastestFinger.hotSeat = null;
  });
}
