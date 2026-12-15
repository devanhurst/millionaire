import type {
  FastestFingerPlayer,
  FastestFingerQuestion,
  FastestFingerResponse,
  OptionLetter,
} from "@/types";
import { OPTION_LETTERS } from "@/types";

// Timing of the round's on-air moments. Tune these to the sound files.
export const FASTEST_FINGER_TIMING = {
  // The question goes up this long after the lights go down…
  questionAfterLightsMs: 1000,
  // …the lights pulse on each stab of the three-stab cue…
  beatsMs: [350, 720, 1040],
  // …then, a beat after the last has rung out, the answers appear and the
  // think music starts. Its closing hit lands 20 seconds in, on the default
  // time limit.
  answersAtMs: 2500,
  // The results board lights one name every this often, bottom to top…
  sweepStepMs: 250,
  // …and the fastest starts flashing this long after the last.
  winnerAfterSweepMs: 600,
  // The winner's sting comes in a second after their name starts to flash.
  winnerStingAfterFlashMs: 1000,
};

export const DEFAULT_TIME_LIMIT = 20;

export const isCorrectOrder = (answer: readonly OptionLetter[], order: readonly OptionLetter[]) =>
  answer.length === order.length && answer.every((letter, index) => letter === order[index]);

// A valid correct order: each of A–D exactly once.
export const isFullOrder = (order: readonly string[]): order is OptionLetter[] =>
  order.length === OPTION_LETTERS.length && OPTION_LETTERS.every((letter) => order.includes(letter));

// Times show to the hundredth, so that's how close a tie is.
export const hundredths = (ms: number) => Math.round(ms / 10);
export const formatTime = (ms: number) => (hundredths(ms) / 100).toFixed(2);

export interface Standing extends FastestFingerPlayer {
  answer: OptionLetter[] | null;
  ms: number | null;
  correct: boolean;
}

// Every player in seat order, with how they did.
export function standings(
  players: FastestFingerPlayer[],
  responses: Record<string, FastestFingerResponse>,
  order: readonly OptionLetter[],
): Standing[] {
  return players.map((player) => {
    const response = responses[player.id];
    return {
      ...player,
      answer: response?.answer ?? null,
      ms: response?.ms ?? null,
      correct: !!response && isCorrectOrder(response.answer, order),
    };
  });
}

// Correct answerers first, then the wrong, then those who didn't answer; each
// group fastest first. Seat order breaks ties.
export function rankedStandings(rows: Standing[]): Standing[] {
  const group = (row: Standing) => (row.answer ? (row.correct ? 0 : 1) : 2);
  return rows
    .map((row, seat) => ({ row, seat }))
    .sort(
      (a, b) =>
        group(a.row) - group(b.row) ||
        (a.row.ms ?? Infinity) - (b.row.ms ?? Infinity) ||
        a.seat - b.seat,
    )
    .map(({ row }) => row);
}

export type Outcome =
  | { kind: "winner"; id: string; ms: number }
  | { kind: "tie"; ids: string[]; ms: number }
  | { kind: "nobody" };

export function outcome(rows: Standing[]): Outcome {
  const correct = rows.filter((row) => row.correct && row.ms !== null);
  if (!correct.length) return { kind: "nobody" };
  const best = Math.min(...correct.map((row) => hundredths(row.ms!)));
  const fastest = correct.filter((row) => hundredths(row.ms!) === best);
  const ms = Math.min(...fastest.map((row) => row.ms!));
  return fastest.length === 1 ? { kind: "winner", id: fastest[0].id, ms } : { kind: "tie", ids: fastest.map((row) => row.id), ms };
}

// The results board lists ten names a column, and up to three columns. Each
// column lights from the bottom up, side by side.
const BOARD_ROWS = 10;
const BOARD_MAX_COLUMNS = 3;
export function boardLayout(players: number) {
  const columns = Math.max(1, Math.min(BOARD_MAX_COLUMNS, Math.ceil(players / BOARD_ROWS)));
  return { columns, rows: Math.max(1, Math.ceil(players / columns)) };
}

// How long the board takes to light every name.
export const sweepMs = (players: number) => boardLayout(players).rows * FASTEST_FINGER_TIMING.sweepStepMs;

export const formatOrder = (order: readonly OptionLetter[]) => order.join(", ");

export const blankFastestFingerQuestion = (): FastestFingerQuestion => ({
  text: "",
  answers: { A: "", B: "", C: "", D: "" },
  order: ["A", "B", "C", "D"],
  note: "",
});

// Samples to start from. Load your own in the Fastest Finger questions panel.
export const SAMPLE_FASTEST_FINGER_QUESTIONS: FastestFingerQuestion[] = [
  {
    text: "Put these planets in order of their distance from the Sun, starting with the closest.",
    answers: { A: "Mars", B: "Venus", C: "Jupiter", D: "Mercury" },
    order: ["D", "B", "A", "C"],
    note: "Mercury, Venus, Mars, Jupiter.",
  },
  {
    text: "Put these events in chronological order, starting with the earliest.",
    answers: {
      A: "The first Moon landing",
      B: "The fall of the Berlin Wall",
      C: "The sinking of the Titanic",
      D: "The end of World War II",
    },
    order: ["C", "D", "A", "B"],
    note: "Titanic 1912, end of WWII 1945, Moon landing 1969, Berlin Wall 1989.",
  },
  {
    text: "Put these quantities in order, starting with the smallest.",
    answers: { A: "A dozen", B: "A score", C: "A gross", D: "A baker's dozen" },
    order: ["A", "D", "B", "C"],
    note: "12, 13, 20, 144.",
  },
  {
    text: "Put these words in alphabetical order.",
    answers: { A: "Mango", B: "Mandarin", C: "Manatee", D: "Mantle" },
    order: ["C", "B", "A", "D"],
    note: "Manatee, Mandarin, Mango, Mantle.",
  },
  {
    text: "Put these countries in order of total area, starting with the largest.",
    answers: { A: "Canada", B: "Russia", C: "Brazil", D: "Australia" },
    order: ["B", "A", "C", "D"],
    note: "Russia, Canada, Brazil, Australia.",
  },
  {
    text: "Put these animals in order of size, starting with the smallest.",
    answers: { A: "Blue whale", B: "Elephant", C: "Mouse", D: "Horse" },
    order: ["C", "D", "B", "A"],
    note: "Mouse, horse, elephant, blue whale.",
  },
  // From the show: Bob House's Fastest Finger question, June 2000.
  {
    text: "Put the following Asian capitals in order, starting in the west.",
    answers: { A: "Tokyo", B: "Beijing", C: "Seoul", D: "Bangkok" },
    order: ["D", "B", "C", "A"],
    note: "Bangkok, Beijing, Seoul, Tokyo.",
  },
  // From the show: Kevin Olmstead's Fastest Finger question, April 2001.
  {
    text: "Put these novelists in order according to their year of birth, starting with the earliest.",
    answers: { A: "Stephen Crane", B: "Joyce Carol Oates", C: "Louis L'Amour", D: "Terry McMillan" },
    order: ["A", "C", "B", "D"],
    note: "Crane 1871, L'Amour 1908, Oates 1938, McMillan 1951.",
  },
  // From the show: Tom Hoobler's Fastest Finger question, June 2001.
  {
    text: "Put these world leaders in order by their year of birth, starting with the earliest.",
    answers: { A: "Chiang Kai-shek", B: "John Major", C: "Indira Gandhi", D: "Napoleon Bonaparte" },
    order: ["D", "A", "C", "B"],
    note: "Napoleon 1769, Chiang 1887, Gandhi 1917, Major 1943.",
  },
];
