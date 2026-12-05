import type {
  AskTheAudienceState,
  GameSnapshot,
  GameState,
  PresentationState,
  QuestionState,
  RoomState,
} from "@/types";
import { allAs } from "@/lib/questionStacks";

export const defaultGameState = (): GameState => ({
  correctAnswers: 0,
  lifelines: {
    "fifty-fifty": true,
    "phone-a-friend": true,
    "ask-the-audience": true,
  },
  over: false,
});

export const defaultQuestionState = (): QuestionState => ({
  question: null,
  lockedAnswer: null,
  answerRevealed: false,
  answerVisibility: { A: false, B: false, C: false, D: false },
  lifelinesUsed: [],
});

export const defaultAskTheAudienceState = (): AskTheAudienceState => ({
  roomCodeRevealed: false,
  graphRevealed: false,
  resultsRevealed: false,
  voting: false,
  voteId: null,
  votes: {},
  results: { A: 0, B: 0, C: 0, D: 0 },
});

export const defaultPresentationState = (): PresentationState => ({
  lights: "up",
  moneyStrap: false,
  moneyTreeVisible: true,
  confettiStartedAt: null,
  phoneAFriend: { startedAt: null, endedEarly: false },
});

export const defaultRoomState = (): RoomState => ({
  code: null,
  displayKey: null,
  online: false,
  status: "offline",
  error: null,
  presence: { displays: 0, audience: 0 },
});

export const defaultSnapshot = (): GameSnapshot => ({
  rev: 0,
  questionStack: structuredClone(allAs),
  game: defaultGameState(),
  question: defaultQuestionState(),
  askTheAudience: defaultAskTheAudienceState(),
  presentation: defaultPresentationState(),
  room: defaultRoomState(),
});
