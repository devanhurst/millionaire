export type OptionLetter = "A" | "B" | "C" | "D";
export const OPTION_LETTERS: readonly OptionLetter[] = ["A", "B", "C", "D"];

export type Lifeline = "fifty-fifty" | "phone-a-friend" | "ask-the-audience";

export interface Question {
  number: number;
  value: number;
  safety: boolean;
  text: string;
  answers: Record<OptionLetter, string>;
  correctAnswer: OptionLetter;
  fiftyFifty: OptionLetter;
  questionNote: string;
  answerNote: string;
}

export interface GameState {
  correctAnswers: number;
  lifelines: Record<Lifeline, boolean>;
  // Set when the contestant answers wrong, walks away or wins the top prize.
  over: boolean;
}

export interface QuestionState {
  question: Question | null;
  lockedAnswer: OptionLetter | null;
  answerRevealed: boolean;
  answerVisibility: Record<OptionLetter, boolean>;
  // Lifelines played on this question, in order.
  lifelinesUsed: Lifeline[];
}

export interface AskTheAudienceState {
  roomCodeRevealed: boolean;
  graphRevealed: boolean;
  resultsRevealed: boolean;
  voting: boolean;
  voteId: string | null;
  votes: Record<string, OptionLetter>;
  results: Record<OptionLetter, number>;
}

export type LightState = "up" | "round-1" | "round-2" | "round-3";

// Timestamps here are on the clock of the tab that wrote them; views shift
// them by the offset measured on each snapshot (see store.ts).
export interface PresentationState {
  lights: LightState;
  moneyStrap: boolean;
  moneyTreeVisible: boolean;
  confettiStartedAt: number | null;
  phoneAFriend: { startedAt: number | null; endedEarly: boolean };
}

export type RoomStatus = "offline" | "connecting" | "online" | "error";

export interface RoomState {
  code: string | null;
  displayKey: string | null;
  online: boolean;
  status: RoomStatus;
  error: string | null;
  presence: { displays: number; audience: number };
}

export interface GameSnapshot {
  rev: number;
  questionStack: Question[];
  game: GameState;
  question: QuestionState;
  askTheAudience: AskTheAudienceState;
  presentation: PresentationState;
  room: RoomState;
}

export type SfxAction =
  | { action: "sting" | "play" | "bed"; cue: string }
  | { action: "resume-bed"; cue?: string }
  | { action: "stop" };

export type GameEvent =
  | ({ type: "sfx" } & SfxAction)
  | { type: "ping-lifeline"; lifeline: Lifeline };
