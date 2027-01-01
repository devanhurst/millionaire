import { parse } from "csv-parse/browser/esm/sync";
import type { FastestFingerQuestion, OptionLetter, Question } from "@/types";
import { OPTION_LETTERS } from "@/types";
import { translate } from "@/i18n";
import { isFullOrder } from "./fastestFinger";

const REQUIRED_COLUMNS = [
  "Question",
  "Value",
  "Answer A",
  "Answer B",
  "Answer C",
  "Answer D",
  "Correct Answer",
];

const WRITTEN_COLUMNS = ["Question", "Answer A", "Answer B", "Answer C", "Answer D"];

// The columns a question CSV has, in the order questionsToCsv writes them.
export const CSV_COLUMNS = [
  "Level",
  "Value",
  "Safety",
  "Question",
  "Answer A",
  "Answer B",
  "Answer C",
  "Answer D",
  "Correct Answer",
  "Fifty-Fifty Answer",
  "Question Notes",
  "Answer Notes",
];

function letter(value: string, column: string, row: number): OptionLetter {
  const upper = value.trim().toUpperCase() as OptionLetter;
  if (!OPTION_LETTERS.includes(upper)) throw new Error(translate("errors.csvLetter", { row, column }));
  return upper;
}

export function questionsFromCsv(text: string): Question[] {
  const records: Record<string, string>[] = parse(text, { columns: true, skip_empty_lines: true });

  return records
    .map((record, index) => {
      const row = index + 2;
      // A question still to be written, as in a download of an unfinished set.
      const blank = WRITTEN_COLUMNS.every((column) => !record[column]?.trim());
      for (const column of blank ? ["Value"] : REQUIRED_COLUMNS) {
        if (!record[column]) throw new Error(translate("errors.csvMissing", { row, column }));
      }
      return {
        text: record.Question ?? "",
        number: parseInt(record.Level, 10) || index + 1,
        value: parseFloat(record.Value),
        safety: record.Safety?.toUpperCase() === "TRUE",
        answers: {
          A: record["Answer A"] ?? "",
          B: record["Answer B"] ?? "",
          C: record["Answer C"] ?? "",
          D: record["Answer D"] ?? "",
        },
        correctAnswer: blank ? ("A" as const) : letter(record["Correct Answer"], "Correct Answer", row),
        fiftyFifty: record["Fifty-Fifty Answer"]?.trim() ? letter(record["Fifty-Fifty Answer"], "Fifty-Fifty Answer", row) : ("" as const),
        questionNote: record["Question Notes"] ?? "",
        answerNote: record["Answer Notes"] ?? "",
      };
    })
    .sort((a, b) => a.number - b.number);
}

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Writes a stack in the format questionsFromCsv reads, so a download can be
// edited in a spreadsheet and loaded again.
export function questionsToCsv(stack: Question[]): string {
  const rows = stack.map((question, index) => [
    index + 1,
    question.value,
    question.safety ? "TRUE" : "FALSE",
    question.text,
    question.answers.A,
    question.answers.B,
    question.answers.C,
    question.answers.D,
    question.correctAnswer,
    question.fiftyFifty,
    question.questionNote,
    question.answerNote,
  ]);
  return [CSV_COLUMNS, ...rows].map((row) => row.map(csvField).join(",")).join("\r\n") + "\r\n";
}

// Fastest Finger questions: four answers and their correct order, written as
// letters ("DBAC" or "D, B, A, C").
export const FASTEST_FINGER_CSV_COLUMNS = ["Question", "Answer A", "Answer B", "Answer C", "Answer D", "Correct Order", "Notes"];

export function parseOrderText(text: string): OptionLetter[] | null {
  const letters = text.toUpperCase().replace(/[^A-Z]/g, "").split("");
  return isFullOrder(letters) ? letters : null;
}

export function fastestFingerFromCsv(text: string): FastestFingerQuestion[] {
  const records: Record<string, string>[] = parse(text, { columns: true, skip_empty_lines: true });
  return records.map((record, index) => {
    const row = index + 2;
    for (const column of FASTEST_FINGER_CSV_COLUMNS.slice(0, 6)) {
      if (!record[column]) throw new Error(translate("errors.csvMissing", { row, column }));
    }
    const order = parseOrderText(record["Correct Order"]);
    if (!order) throw new Error(translate("errors.csvOrder", { row }));
    return {
      text: record.Question,
      answers: { A: record["Answer A"], B: record["Answer B"], C: record["Answer C"], D: record["Answer D"] },
      order,
      note: record.Notes ?? "",
    };
  });
}

export function fastestFingerToCsv(questions: FastestFingerQuestion[]): string {
  const rows = questions.map((question) => [
    question.text,
    question.answers.A,
    question.answers.B,
    question.answers.C,
    question.answers.D,
    question.order.join(""),
    question.note,
  ]);
  return [FASTEST_FINGER_CSV_COLUMNS, ...rows].map((row) => row.map(csvField).join(",")).join("\r\n") + "\r\n";
}
