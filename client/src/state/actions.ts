import { toRaw } from "vue";
import type { Lifeline, OptionLetter, Question, SafetyNetMode, SfxAction } from "@/types";
import { OPTION_LETTERS } from "@/types";
import { newId, newRoomCode } from "@/lib/ids";
import { newDisplayKeys } from "@/lib/graphicLinks";
import { ladderStats } from "@/lib/ladderStats";
import { questionCues } from "@/lib/rounds";
import {
  chosenSafetyNet,
  firstSafetyNet,
  playedLadder,
  playerChoosesNet,
  safetyNetPending,
} from "@/lib/safetyNets";
import {
  defaultAskTheAudienceState,
  defaultFastestFingerRound,
  defaultGameState,
  defaultPresentationState,
  defaultQuestionState,
  defaultRulesState,
} from "./defaults";
import { emit, mutate, state } from "./store";

export function sfx(sound: SfxAction) {
  emit({ type: "sfx", ...sound });
}

// The ladder as this game plays it, with the safety nets where the settings
// and the contestant put them: see safetyNets.ts.
export const ladder = () => playedLadder(state);

// The sounds and lights of a question, by its place in its round: see rounds.ts.
const cuesFor = (number: number) => questionCues(ladder(), number, safetyNetPending(state));

export const nextQuestion = (): Question | undefined =>
  state.game.over ? undefined : ladder()[state.game.correctAnswers];

// Before the lights go down on a question past the first safety net and short
// of the top, the contestant may make it their second net, once a game. Until
// the lights go down the pick can be undone.
export function safetyNetOffer(): { number: number; chosen: boolean } | null {
  if (!playerChoosesNet(state) || state.presentation.lights !== "up") return null;
  const next = nextQuestion();
  const first = firstSafetyNet(state.questionStack);
  if (!next || !first || next.number <= first.number || next.number >= state.questionStack.length) return null;
  const chosen = chosenSafetyNet(state);
  if (chosen !== null && chosen !== next.number) return null;
  return { number: next.number, chosen: chosen === next.number };
}

export function toggleChosenSafetyNet() {
  const offer = safetyNetOffer();
  if (!offer) return;
  mutate((draft) => {
    draft.game.chosenSafetyNet = offer.chosen ? null : offer.number;
  });
}

export function setSafetyNetMode(mode: SafetyNetMode) {
  mutate((draft) => {
    draft.settings.safetyNets = mode;
  });
}

// Whether the next question opens with a lights-down cue that hasn't played yet.
// Round 1's later questions play under the bed its first question started, so
// they get no lights-down cue and no new bed.
export function lightsDownPending(): boolean {
  const question = nextQuestion();
  return !!question && !!cuesFor(question.number).lightsDown && state.presentation.lights === "up";
}

export function lightsDown() {
  const question = nextQuestion();
  if (!question) return;
  const cues = cuesFor(question.number);
  if (!cues.lightsDown) return;
  sfx({ action: "play", cue: cues.lightsDown });
  mutate((draft) => {
    draft.presentation.lights = cues.lights;
    draft.presentation.rules = defaultRulesState();
  });
}

export function fireNextQuestion() {
  const question = nextQuestion();
  if (!question) return;
  mutate((draft) => {
    draft.askTheAudience = defaultAskTheAudienceState();
    // From the stack itself, with the safety net as this game plays it.
    const fired = structuredClone(toRaw(state.questionStack[question.number - 1]));
    draft.question = { ...defaultQuestionState(), question: { ...fired, safety: question.safety } };
    draft.presentation.rules = defaultRulesState();
    draft.presentation.moneyStrap = false;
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
  state.questionStack.length > 0 &&
  state.presentation.lights === "up";

// The safe havens the host names, bottom first. The top prize isn't one.
export const rulesSafeHavens = (): Question[] =>
  ladder().filter((question) => question.safety && question.number < state.questionStack.length);

export function explainTheRules() {
  mutate((draft) => {
    draft.presentation.rules = { ...defaultRulesState(), active: true };
    draft.presentation.moneyTreeVisible = true;
  });
  sfx({ action: "play", cue: "soundboard:explain-the-rules" });
}

export function climbMoneyTree() {
  mutate((draft) => {
    draft.presentation.rules = { active: true, climbStartedAt: Date.now(), safeHaven: null };
  });
}

export function showRulesSafeHaven(number: number) {
  mutate((draft) => {
    draft.presentation.rules = { active: true, climbStartedAt: null, safeHaven: number };
  });
}

// The tree empties again, and the rules carry on.
export function clearRulesTree() {
  mutate((draft) => {
    draft.presentation.rules = { active: true, climbStartedAt: null, safeHaven: null };
  });
}

// Back to the game's own tree. The music plays on until the lights go down.
export function finishRules() {
  mutate((draft) => {
    draft.presentation.rules = defaultRulesState();
  });
}

export function killQuestion() {
  mutate((draft) => {
    draft.question = defaultQuestionState();
    draft.askTheAudience = defaultAskTheAudienceState();
    draft.presentation.moneyStrap = false;
    draft.presentation.totalPrize = null;
    draft.presentation.millionaire = false;
  });
}

export function showAnswer(letter: OptionLetter) {
  mutate((draft) => {
    draft.question.answerVisibility[letter] = true;
  });
}

export function showAllAnswers() {
  mutate((draft) => {
    for (const letter of OPTION_LETTERS) draft.question.answerVisibility[letter] = true;
  });
}

export function toggleAnswerVisibility(letter: OptionLetter) {
  mutate((draft) => {
    draft.question.answerVisibility[letter] = !draft.question.answerVisibility[letter];
  });
}

export function lockAnswer(letter: OptionLetter) {
  if (state.question.answerRevealed || state.question.walkedAway) return;
  mutate((draft) => {
    draft.question.lockedAnswer = letter;
  });
  const { finalAnswer } = cuesFor(state.question.question?.number ?? 1);
  if (finalAnswer) sfx({ action: "play", cue: finalAnswer });
}

// The contestant takes the money: the music fades, and the host reveals the
// answer afterwards, with no sound.
export const WALK_AWAY_FADE_MS = 3000;

export function walkAway() {
  const { question, answerRevealed, lockedAnswer, walkedAway } = state.question;
  if (!question || answerRevealed || lockedAnswer || walkedAway) return;
  mutate((draft) => {
    draft.question.walkedAway = true;
  });
  sfx({ action: "fade", ms: WALK_AWAY_FADE_MS });
}

// What the contestant leaves with once the game ends short of the top prize:
// all they've banked after walking away, the last safe haven after a wrong answer.
export function prizeMoney(): number {
  const stats = ladderStats(ladder(), state.game.correctAnswers);
  return state.question.lockedAnswer ? stats.guaranteed : stats.banked;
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
  if (!question) return;
  const isCorrect = state.question.lockedAnswer === question.correctAnswer;
  const { number } = question;
  const isLast = number >= state.questionStack.length;
  const cues = cuesFor(number);

  // A wrong answer or a walk-away (revealing with nothing locked) ends the
  // game, and so does winning the last question.
  mutate((draft) => {
    draft.question.answerRevealed = true;
    // Nothing locked in is a walk-away, even without the Walk away button.
    if (!draft.question.lockedAnswer) draft.question.walkedAway = true;
    draft.presentation.lights = "up";
    if (isCorrect) draft.game.correctAnswers += 1;
    if (!isCorrect || isLast) draft.game.over = true;
  });

  if (isCorrect) {
    sfx({ action: cues.correctIsSting ? "sting" : "play", cue: cues.correctAnswer });
    const stillShowing = () =>
      state.question.question?.number === number && state.question.answerRevealed;
    // The answer flashes green first; then the money strap takes the
    // question's place, or for the top prize the millionaire strap does.
    setTimeout(() => {
      if (!stillShowing()) return;
      mutate((draft) => {
        if (isLast) draft.presentation.millionaire = true;
        else draft.presentation.moneyStrap = true;
      });
    }, 1000);
    if (isLast) {
      setTimeout(() => mutate((draft) => (draft.presentation.confettiStartedAt = Date.now())), 2000);
    }
  } else if (state.question.lockedAnswer) {
    sfx({ action: "play", cue: cues.wrongAnswer });
  }
}

export function useFiftyFifty() {
  const question = state.question.question;
  if (!question) return;
  let kept = question.fiftyFifty;
  if (!kept) {
    const wrong = OPTION_LETTERS.filter((letter) => letter !== question.correctAnswer);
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
  });
  sfx({ action: "sting", cue: "lifelines:fifty-fifty" });
}

export function usePhoneAFriend() {
  mutate((draft) => {
    draft.game.lifelines["phone-a-friend"] = false;
    draft.question.lifelinesUsed.push("phone-a-friend");
    // A fresh call, even if the lifeline was given back after an earlier one.
    draft.presentation.phoneAFriend = { startedAt: null, endedEarly: false };
  });
  sfx({ action: "play", cue: "lifelines:phone-a-friend:prelude" });
}

export function useAskTheAudience() {
  mutate((draft) => {
    draft.game.lifelines["ask-the-audience"] = false;
    draft.question.lifelinesUsed.push("ask-the-audience");
    draft.askTheAudience.roomCodeRevealed = true;
  });
  sfx({ action: "play", cue: "lifelines:ask-the-audience:prelude" });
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
  });
  setTimeout(() => sfx({ action: "play", cue: "lifelines:ask-the-audience:timer" }), 2000);
}

export function recordVote(voterId: string, voteId: string, answer: OptionLetter) {
  const ata = state.askTheAudience;
  if (!ata.voting || ata.voteId !== voteId || ata.votes[voterId] || !OPTION_LETTERS.includes(answer)) {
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

export function voteShares(counts: Record<OptionLetter, number>): Record<OptionLetter, number> {
  const total = OPTION_LETTERS.reduce((sum, letter) => sum + counts[letter], 0);
  const share = (letter: OptionLetter) => (total ? counts[letter] / total : 0);
  return { A: share("A"), B: share("B"), C: share("C"), D: share("D") };
}

export function revealResults(manualCounts?: Record<OptionLetter, number>) {
  mutate((draft) => {
    const ata = draft.askTheAudience;
    ata.voting = false;
    ata.results = voteShares(manualCounts ?? tallyVotes(ata.votes));
    ata.resultsRevealed = true;
    ata.roomCodeRevealed = false;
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
    draft.presentation.phoneAFriend = { startedAt: Date.now(), endedEarly: false };
  });
  phoneAFriendTimers = [
    setTimeout(() => sfx({ action: "play", cue: "lifelines:phone-a-friend:countdown" }), 1000),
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
  mutate((draft) => {
    draft.game.lifelines[lifeline] = !draft.game.lifelines[lifeline];
  });
}

export function pingLifeline(lifeline: Lifeline) {
  emit({ type: "ping-lifeline", lifeline });
  sfx({ action: "sting", cue: `lifeline-pings:${lifeline}` });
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

export function loadQuestionStack(stack: Question[]) {
  mutate((draft) => {
    draft.questionStack = structuredClone(toRaw(stack));
    draft.game = { ...defaultGameState(), contestant: draft.game.contestant };
    draft.question = defaultQuestionState();
  });
}

// Editing the stack. A question's number is its place in the stack, which
// the sound cues and the ladder go by, so every change renumbers.
function renumber(stack: Question[]) {
  stack.forEach((question, index) => (question.number = index + 1));
}

export function updateQuestion(index: number, question: Question) {
  mutate((draft) => {
    const edited = { ...structuredClone(toRaw(question)), number: index + 1 };
    draft.questionStack[index] = edited;
    // A fix to the question on screen shows straight away.
    if (draft.question.question?.number === edited.number) draft.question.question = structuredClone(edited);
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
    fiftyFifty: "B",
    questionNote: "",
    answerNote: "",
  };
}

export function addQuestion(question: Question) {
  mutate((draft) => {
    draft.questionStack.push(structuredClone(toRaw(question)));
    renumber(draft.questionStack);
  });
}

export function removeQuestion(index: number) {
  mutate((draft) => {
    draft.questionStack.splice(index, 1);
    renumber(draft.questionStack);
  });
}

// Moves a question up or down the ladder. The ladder's values and safe
// havens stay where they are; only the questions trade places.
export function moveQuestion(index: number, offset: number) {
  const target = index + offset;
  if (target < 0 || target >= state.questionStack.length) return;
  mutate((draft) => {
    const stack = draft.questionStack;
    const levels = stack.map(({ value, safety }) => ({ value, safety }));
    const [question] = stack.splice(index, 1);
    stack.splice(target, 0, question);
    stack.forEach((each, at) => Object.assign(each, levels[at]));
    renumber(stack);
  });
}

export function newGame() {
  phoneAFriendTimers.forEach(clearTimeout);
  mutate((draft) => {
    // The contestant stays: a new game is usually theirs until the next
    // Fastest Finger winner takes the seat.
    draft.game = { ...defaultGameState(), contestant: draft.game.contestant };
    draft.question = defaultQuestionState();
    draft.askTheAudience = defaultAskTheAudienceState();
    draft.presentation = {
      ...defaultPresentationState(),
      moneyTreeVisible: draft.presentation.moneyTreeVisible,
    };
    Object.assign(draft.fastestFinger, defaultFastestFingerRound());
  });
  sfx({ action: "stop" });
}

// Remote displays, through the relay.
export function goOnline() {
  mutate((draft) => {
    draft.room.code ??= newRoomCode();
    draft.room.displayKeys ??= newDisplayKeys();
    draft.room.online = true;
  });
}

export function goOffline() {
  mutate((draft) => {
    Object.assign(draft.room, { online: false, status: "offline", error: null, presence: { displays: 0 } });
  });
}

export function resetDisplayKeys() {
  mutate((draft) => {
    draft.room.displayKeys = newDisplayKeys();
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
    Object.assign(draft.audience, { online: false, status: "offline", error: null, members: 0 });
    draft.audience.roster = draft.audience.roster.map((member) => ({ ...member, online: false }));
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
