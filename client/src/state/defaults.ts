import type {
  AskTheAudienceState,
  AudienceState,
  FastestFingerState,
  GameSnapshot,
  GameState,
  PresentationState,
  QuestionState,
  RoomState,
  RulesState,
  SettingsState,
} from "@/types";
import { ogiOgas } from "@/lib/questionStacks";
import { DEFAULT_TIME_LIMIT, SAMPLE_FASTEST_FINGER_QUESTIONS } from "@/lib/fastestFinger";

export const DEFAULT_CURRENCY_SYMBOL = "$";
export const DEFAULT_MILLIONAIRE_TITLE = "MILLIONAIRE";
export const MAX_MILLIONAIRE_TITLE_LENGTH = 14;

export const defaultSettingsState = (): SettingsState => ({
  currencySymbol: DEFAULT_CURRENCY_SYMBOL,
  millionaireTitle: "",
  // Switch the Question needs questions of its own, and Ask the Host a host
  // who can play along, so a show opts in to them.
  lifelinesAvailable: {
    "fifty-fifty": true,
    "phone-a-friend": true,
    "ask-the-audience": true,
    "ask-the-host": false,
    "switch-the-question": false,
  },
  volume: 1,
});

export const defaultGameState = (): GameState => ({
  correctAnswers: 0,
  contestant: "",
  lifelines: {
    "fifty-fifty": true,
    "phone-a-friend": true,
    "ask-the-audience": true,
    "ask-the-host": true,
    "switch-the-question": true,
  },
  // What a show with the default settings starts with; see startingLifelines.
  lifelinesEnabled: {
    "fifty-fifty": true,
    "phone-a-friend": true,
    "ask-the-audience": true,
    "ask-the-host": false,
    "switch-the-question": false,
  },
  over: false,
});

export const defaultQuestionState = (): QuestionState => ({
  question: null,
  lockedAnswer: null,
  answerRevealed: false,
  answerVisibility: { A: false, B: false, C: false, D: false },
  lifelinesUsed: [],
  walkedAway: false,
  switchPhase: null,
});

export const defaultAskTheAudienceState = (): AskTheAudienceState => ({
  roomCodeRevealed: false,
  graphRevealed: false,
  resultsRevealed: false,
  voting: false,
  voteId: null,
  votes: {},
  results: { A: 0, B: 0, C: 0, D: 0 },
  lightsRestore: null,
});

export const defaultPresentationState = (): PresentationState => ({
  lights: "up",
  lightsInstant: false,
  moneyStrap: false,
  valueShown: false,
  lifelinesShown: false,
  totalPrize: null,
  millionaire: false,
  moneyTreeVisible: true,
  confettiStartedAt: null,
  phoneAFriend: { startedAt: null, endedEarly: false },
  askingHost: false,
  rules: defaultRulesState(),
});

export const defaultRulesState = (): RulesState => ({
  active: false,
  climbStartedAt: null,
  safeHaven: null,
});

export const defaultRoomState = (): RoomState => ({
  code: null,
  hostKey: null,
  online: false,
  status: "offline",
  error: null,
  presence: { displays: 0 },
});

export const defaultAudienceState = (): AudienceState => ({
  code: null,
  online: false,
  status: "offline",
  error: null,
  members: 0,
  roster: [],
});

// The round itself, with no question up. The contestants, questions and
// settings outlast it.
export const defaultFastestFingerRound = (): Omit<
  FastestFingerState,
  "autoAdmit" | "contestants" | "questions" | "questionIndex" | "timeLimit" | "hotSeat"
> => ({
  phase: "idle",
  roundId: null,
  question: null,
  players: [],
  beatsStartedAt: null,
  answersShownAt: null,
  revealed: 0,
  responses: {},
  sweepStartedAt: null,
  winnerShown: false,
});

export const defaultFastestFingerState = (): FastestFingerState => ({
  autoAdmit: true,
  contestants: [],
  questions: structuredClone(SAMPLE_FASTEST_FINGER_QUESTIONS),
  questionIndex: 0,
  timeLimit: DEFAULT_TIME_LIMIT,
  hotSeat: null,
  ...defaultFastestFingerRound(),
});

export const defaultSnapshot = (): GameSnapshot => ({
  rev: 0,
  settings: defaultSettingsState(),
  questionStack: structuredClone(ogiOgas),
  questionStackName: "Ogi Ogas",
  fallbackStack: [],
  fallbackStackName: "",
  game: defaultGameState(),
  question: defaultQuestionState(),
  askTheAudience: defaultAskTheAudienceState(),
  presentation: defaultPresentationState(),
  room: defaultRoomState(),
  audience: defaultAudienceState(),
  fastestFinger: defaultFastestFingerState(),
});
