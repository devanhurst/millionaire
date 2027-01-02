export type OptionLetter = "A" | "B" | "C" | "D";
export const OPTION_LETTERS: readonly OptionLetter[] = ["A", "B", "C", "D"];

export type Lifeline = "fifty-fifty" | "phone-a-friend" | "ask-the-audience" | "ask-the-host" | "switch-the-question" | "double-dip";
// In the order the host is offered them.
export const LIFELINE_KINDS: readonly Lifeline[] = [
  "fifty-fifty",
  "phone-a-friend",
  "ask-the-audience",
  "ask-the-host",
  "switch-the-question",
  "double-dip",
];

// One of the show's lifelines. There can be several of a kind, so each has an id.
export interface LifelineSlot {
  id: string;
  kind: Lifeline;
  // Games start without it, until the host adds it, e.g. once it is earned.
  held: boolean;
}

export interface Question {
  number: number;
  value: number;
  safety: boolean;
  text: string;
  answers: Record<OptionLetter, string>;
  correctAnswer: OptionLetter;
  // The wrong answer 50:50 keeps; empty to pick one at random when it is used.
  fiftyFifty: OptionLetter | "";
  questionNote: string;
  answerNote: string;
}

export interface GameState {
  correctAnswers: number;
  // Who is in the hot seat, for the millionaire strap. Set from the Fastest
  // Finger winner, and editable on the control page.
  contestant: string;
  // Of the show's lifelines (SettingsState.lifelines), by id: those that have
  // been used, and those not in the game, which show nowhere and can't be played.
  lifelinesUsed: string[];
  lifelinesOut: string[];
  // Set when the contestant answers wrong, walks away or wins the top prize.
  over: boolean;
}

// Switch the Question, step by step: its logo goes up over the answers, the
// old question's answer is revealed, then the alternate takes its place. The
// logo stays up until the question is over.
export type SwitchPhase = "placed" | "revealed" | "switched";

export interface QuestionState {
  question: Question | null;
  lockedAnswer: OptionLetter | null;
  answerRevealed: boolean;
  answerVisibility: Record<OptionLetter, boolean>;
  // Lifelines played on this question, in order.
  lifelinesUsed: { id: string; kind: Lifeline }[];
  // The contestant has walked away: the music has faded and the answer is
  // still to be revealed, silently.
  walkedAway: boolean;
  switchPhase: SwitchPhase | null;
  // Double Dip is in play: a wrong first answer, kept here, comes off the board
  // and the contestant answers again. Null when it hasn't been played.
  doubleDip: { wrongAnswer: OptionLetter | null } | null;
}

export interface AskTheAudienceState {
  roomCodeRevealed: boolean;
  graphRevealed: boolean;
  resultsRevealed: boolean;
  voting: boolean;
  voteId: string | null;
  votes: Record<string, OptionLetter>;
  results: Record<OptionLetter, number>;
  // Asking the audience puts the house lights on; this is where the lights
  // were, to bring them back (without the lights-down animation) once the
  // results are revealed. Null when there was nothing to bring back.
  lightsRestore: LightState | null;
}

// Explain the Rules, before question 1: the money tree climbs to the top prize
// as the host says how far it is, then shows each safe haven as though reached.
export interface RulesState {
  // The flow is under way: the music has started and the big button walks it.
  active: boolean;
  // When the money tree began climbing to the top prize.
  climbStartedAt: number | null;
  // The safe haven on show, by question number.
  safeHaven: number | null;
}

export type LightState = "up" | "forward" | "forward-spin" | "fastest-finger" | "round-1" | "round-2" | "round-3";

// Timestamps here are on the clock of the tab that wrote them; views shift
// them by the offset measured on each snapshot (see store.ts).
export interface PresentationState {
  lights: LightState;
  // The lights went down to where they were, with no animation to get there
  // (after Ask the Audience): the stage lights just fade in.
  lightsInstant: boolean;
  moneyStrap: boolean;
  // The question's value in a lozenge at the top right, slid in at the host's
  // request. Off whenever a question appears, and slides out on the reveal or
  // a walk-away.
  valueShown: boolean;
  // The lozenge with the lifelines the contestant has left, over the answers.
  lifelinesShown: boolean;
  // Once the game ends on a wrong answer or a walk-away, the TOTAL PRIZE MONEY
  // strap takes the question's place with what the contestant leaves with.
  totalPrize: number | null;
  // The top prize won: the millionaire strap takes the money strap's place.
  millionaire: boolean;
  moneyTreeVisible: boolean;
  confettiStartedAt: number | null;
  phoneAFriend: { startedAt: number | null; endedEarly: boolean };
  // Ask the Host is in play: its bed is on and the ring of lights is on the
  // host, until they give their final answer.
  askingHost: boolean;
  rules: RulesState;
}

export type RoomStatus = "offline" | "connecting" | "online" | "error";

// The relay room that carries the graphics to displays on other machines.
// Only the host screen needs the key; the other graphics are public.
export interface RoomState {
  code: string | null;
  hostKey: string | null;
  online: boolean;
  status: RoomStatus;
  error: string | null;
  presence: { displays: number };
}

export interface AudienceMember {
  id: string;
  name: string;
  online: boolean;
}

// The Hackbox room the audience joins on their phones to vote.
export interface AudienceState {
  code: string | null;
  online: boolean;
  status: RoomStatus;
  error: string | null;
  members: number;
  // Everyone who has joined the room, in the order they joined. Kept for the
  // whole game, offline or not, so Fastest Finger can tell newcomers apart.
  roster: AudienceMember[];
}

// A Fastest Finger question: four answers to put in order.
export interface FastestFingerQuestion {
  text: string;
  answers: Record<OptionLetter, string>;
  // The correct order, first to last.
  order: OptionLetter[];
  note: string;
}

// The steps of a round, in order. Rules (the music under the host explaining
// the round) can be skipped.
export const FASTEST_FINGER_PHASES = [
  "idle",
  "rules",
  "question",
  "answering",
  "closed",
  "order",
  "board",
  "results",
] as const;
export type FastestFingerPhase = (typeof FASTEST_FINGER_PHASES)[number];

export interface FastestFingerPlayer {
  id: string;
  name: string;
}

export interface FastestFingerResponse {
  answer: OptionLetter[];
  // From the keypad appearing on the phone to the press of Submit.
  ms: number;
}

export interface FastestFingerState {
  // Whether everyone who joins the audience room is a contestant.
  autoAdmit: boolean;
  // Member ids of those who may play, in seat order.
  contestants: string[];
  questions: FastestFingerQuestion[];
  // The question the next round plays.
  questionIndex: number;
  // Seconds to answer.
  timeLimit: number;
  // The member who last won the round and took the hot seat. Their phone says
  // so until Ask the Audience or Fastest Finger is next played, when they join
  // in like everyone else.
  hotSeat: string | null;

  phase: FastestFingerPhase;
  roundId: string | null;
  question: FastestFingerQuestion | null;
  // This round's contestants, fixed when the question goes up.
  players: FastestFingerPlayer[];
  // When the three beats began, before the answers appear.
  beatsStartedAt: number | null;
  answersShownAt: number | null;
  // How many answers the order drawer shows, 0–4.
  revealed: number;
  responses: Record<string, FastestFingerResponse>;
  // When the results board began lighting up the correct answers.
  sweepStartedAt: number | null;
  // Once the sweep is done: the fastest name flashes.
  winnerShown: boolean;
}

// How the game is set up, kept across new games.
export interface SettingsState {
  // Written before every value, as the host typed it, e.g. "$" or "£".
  currencySymbol: string;
  // Custom word shown on the top-prize strap (uppercase, no emoji, max 14 chars; empty uses the default).
  millionaireTitle: string;
  // The lifelines this show uses, in the order they appear; at most
  // MAX_LIFELINES, and any kind more than once.
  lifelines: LifelineSlot[];
  // Master volume, 0–1, for every screen that plays sound, local or remote.
  volume: number;
}

export type StackId = "questionStack" | "fallbackStack";

export interface GameSnapshot {
  rev: number;
  settings: SettingsState;
  questionStack: Question[];
  // Where each stack came from, a file or a sample, for the control page.
  questionStackName: string;
  // Which of the saved stacks it is, if any, so that edits are saved there too.
  questionStackSavedId: string | null;
  // The alternates Switch the Question brings in, one for each question of the
  // stack. Always as long as the stack, or empty when there is none.
  fallbackStack: Question[];
  fallbackStackName: string;
  fallbackStackSavedId: string | null;
  game: GameState;
  question: QuestionState;
  askTheAudience: AskTheAudienceState;
  presentation: PresentationState;
  room: RoomState;
  audience: AudienceState;
  fastestFinger: FastestFingerState;
}

export type SfxAction =
  | { action: "sting" | "bed"; cue: string }
  // With `loopFrom`, it carries on from that many seconds in each time it runs
  // out, without becoming the bed that `resume-bed` brings back. `from` is where
  // it starts, to come back to a bed without its opening.
  | { action: "play"; cue: string; from?: number; loopFrom?: number }
  | { action: "resume-bed"; cue?: string }
  | { action: "stop" }
  // Fades out everything playing, then stops it.
  | { action: "fade"; ms?: number };

export type GameEvent =
  | ({ type: "sfx" } & SfxAction)
  | { type: "ping-lifeline"; id: string };
