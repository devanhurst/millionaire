import { toRaw } from "vue";
import type { GameSnapshot, Lifeline, OptionLetter, Question, SfxAction, StackId } from "@/types";
import { LIFELINE_IDS, OPTION_LETTERS } from "@/types";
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
  mutate((draft) => {
    draft.question.answerVisibility[letter] =
      !draft.question.answerVisibility[letter];
  });
}

export function lockAnswer(letter: OptionLetter) {
  if (state.question.answerRevealed || lifelineHolding()) return;
  mutate((draft) => {
    draft.question.lockedAnswer = letter;
    draft.presentation.lifelinesShown = false;
  });
  // After walking away the host can still sample the guess, in silence.
  if (state.question.walkedAway) return;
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
  const { finalAnswer, thinkMusic } = cuesFor(question.number);
  if (finalAnswer && thinkMusic) sfx({ action: "bed", cue: thinkMusic });
}

// The contestant takes the money: the lights come up and the music fades. The
// host can still lock in a sampled guess, then reveals the answer with no sound.
export const WALK_AWAY_FADE_MS = 3000;

export function walkAway() {
  const { question, answerRevealed, lockedAnswer, walkedAway } = state.question;
  if (!question || answerRevealed || lockedAnswer || walkedAway || lifelineHolding()) return;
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
    sfx({
      action: cues.correctIsSting ? "sting" : "play",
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

export function useFiftyFifty() {
  const question = state.question.question;
  if (!question) return;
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
    draft.game.lifelines["fifty-fifty"] = false;
    draft.question.lifelinesUsed.push("fifty-fifty");
    draft.presentation.lifelinesShown = false;
  });
  sfx({ action: "sting", cue: "lifelines:fifty-fifty" });
}

export function usePhoneAFriend() {
  mutate((draft) => {
    draft.game.lifelines["phone-a-friend"] = false;
    draft.question.lifelinesUsed.push("phone-a-friend");
    draft.presentation.valueShown = false;
    draft.presentation.lifelinesShown = false;
    // A fresh call, even if the lifeline was given back after an earlier one.
    draft.presentation.phoneAFriend = { startedAt: null, endedEarly: false };
  });
  sfx({ action: "play", cue: "lifelines:phone-a-friend:prelude" });
}

export function useAskTheAudience() {
  mutate((draft) => {
    draft.game.lifelines["ask-the-audience"] = false;
    draft.question.lifelinesUsed.push("ask-the-audience");
    draft.presentation.valueShown = false;
    draft.presentation.lifelinesShown = false;
    draft.askTheAudience.roomCodeRevealed = true;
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

export function useSwitchTheQuestion() {
  if (!alternateQuestion() || state.question.switchPhase || lifelineHolding()) return;
  // A call or a vote still under way goes with the old question.
  clearLifelineTimers();
  mutate((draft) => {
    draft.game.lifelines["switch-the-question"] = false;
    draft.question.lifelinesUsed.push("switch-the-question");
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
  mutate((draft) => {
    draft.question = {
      ...defaultQuestionState(),
      question: { ...structuredClone(toRaw(alternate)), number, value, safety },
      lifelinesUsed: ["switch-the-question"],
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

// A call to a friend goes with it, but a vote has to be finished first.
export const hostAskable = () => {
  const { voting, roomCodeRevealed } = state.askTheAudience;
  return !voting && !roomCodeRevealed;
};

export function useAskTheHost() {
  if (!state.question.question || lifelineHolding() || !hostAskable()) return;
  clearLifelineTimers();
  mutate((draft) => {
    draft.game.lifelines["ask-the-host"] = false;
    draft.question.lifelinesUsed.push("ask-the-host");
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

// A lifeline has the floor: nothing can be locked in, and no other lifeline
// played, until it is over.
export const lifelineHolding = () => switchingQuestion() || state.presentation.askingHost;

// The voting timer's music starts a little after the vote opens.
let votingTimer: ReturnType<typeof setTimeout> | undefined;

function clearLifelineTimers() {
  phoneAFriendTimers.forEach(clearTimeout);
  phoneAFriendTimers = [];
  clearTimeout(votingTimer);
}

export function startVoting() {
  mutate((draft) => {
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

export function toggleLifeline(lifeline: Lifeline) {
  if (lifeline === "switch-the-question" && !state.game.lifelines[lifeline]) cancelSwitch();
  if (lifeline === "ask-the-host" && !state.game.lifelines[lifeline]) cancelAskTheHost();
  mutate((draft) => {
    const available = !draft.game.lifelines[lifeline];
    draft.game.lifelines[lifeline] = available;
    // Giving a lifeline back mid-question lets it be played again. 50:50 stays
    // marked, as its eliminated answers are already off the board.
    if (available && lifeline !== "fifty-fifty") {
      draft.question.lifelinesUsed = draft.question.lifelinesUsed.filter(
        (used) => used !== lifeline,
      );
    }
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

// The lifelines a new game starts with: all those the show uses, but for Switch
// the Question, which is earned partway up the ladder.
function startingLifelines(available: Record<Lifeline, boolean>): Record<Lifeline, boolean> {
  return Object.fromEntries(LIFELINE_IDS.map((id) => [id, available[id] && id !== "switch-the-question"])) as Record<Lifeline, boolean>;
}

// Chooses whether the show uses a lifeline at all. One it stops using leaves
// the game too. One it starts using is in from the start of a game if it
// usually is, but joins a game under way only when the host adds it.
export function setLifelineAvailable(lifeline: Lifeline, available: boolean) {
  if (state.settings.lifelinesAvailable[lifeline] === available) return;
  mutate((draft) => {
    draft.settings.lifelinesAvailable[lifeline] = available;
    if (available && !gameUnderWay())
      draft.game.lifelinesEnabled[lifeline] = startingLifelines(draft.settings.lifelinesAvailable)[lifeline];
  });
  if (!available) setLifelineEnabled(lifeline, false);
}

// Puts a lifeline in the game or takes it out, at any point. One that joins
// flashes on the money tree once it has settled in beside the others.
const LIFELINE_JOIN_MS = 1000;

export function setLifelineEnabled(lifeline: Lifeline, enabled: boolean) {
  if (state.game.lifelinesEnabled[lifeline] === enabled) return;
  mutate((draft) => {
    draft.game.lifelinesEnabled[lifeline] = enabled;
  });
  if (!enabled) {
    if (lifeline === "switch-the-question") cancelSwitch();
    if (lifeline === "ask-the-host") cancelAskTheHost();
    return;
  }
  setTimeout(() => {
    if (state.game.lifelinesEnabled[lifeline] && state.game.lifelines[lifeline])
      pingLifeline(lifeline);
  }, LIFELINE_JOIN_MS);
}

// The pings rise in pitch along the lifelines in the game, in the order the
// money tree shows them, with no step missing for one that isn't in it.
export function pingLifeline(lifeline: Lifeline) {
  const place = LIFELINE_IDS.filter((id) => state.game.lifelinesEnabled[id]).indexOf(lifeline) + 1;
  if (!place) return;
  emit({ type: "ping-lifeline", lifeline });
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
    lifelinesEnabled: startingLifelines(draft.settings.lifelinesAvailable),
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
export function loadQuestionStack(stack: Question[], name = state.questionStackName) {
  const underWay = gameUnderWay();
  if (underWay) clearLifelineTimers();
  mutate((draft) => {
    draft.questionStackName = name;
    draft.questionStack = renumber(structuredClone(toRaw(stack)));
    // The alternates go by place, so they only fit a stack of the same length.
    if (draft.fallbackStack.length !== stack.length) {
      draft.fallbackStack = [];
      draft.fallbackStackName = "";
    }
    if (underWay) resetGame(draft);
  });
  if (underWay) sfx({ action: "stop" });
}

// The stack Switch the Question draws on. It must have a question for each in
// the main stack; returns whether it was accepted. The game carries on.
export function setFallbackStack(stack: Question[], name = ""): boolean {
  if (stack.length !== state.questionStack.length) return false;
  mutate((draft) => {
    draft.fallbackStack = renumber(structuredClone(toRaw(stack)));
    draft.fallbackStackName = name;
  });
  return true;
}

export function clearFallbackStack() {
  mutate((draft) => {
    draft.fallbackStack = [];
    draft.fallbackStackName = "";
  });
}

// Editing the stack. A question's number is its place in the stack, which
// the sound cues and the ladder go by, so every change renumbers. The safety
// nets follow the stack's length, so every change puts them back in place.
function renumber(stack: Question[]): Question[] {
  stack.forEach((question, index) => (question.number = index + 1));
  return withFormatSafetyNets(stack);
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
