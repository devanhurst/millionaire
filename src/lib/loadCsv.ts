import { parse } from "csv-parse/browser/esm/sync";
import type { OptionLetter, Question } from "@/types";
import { OPTION_LETTERS } from "@/types";

const REQUIRED_COLUMNS = [
  "Question",
  "Value",
  "Answer A",
  "Answer B",
  "Answer C",
  "Answer D",
  "Correct Answer",
  "Fifty-Fifty Answer",
];

function letter(value: string, column: string, row: number): OptionLetter {
  const upper = value.trim().toUpperCase() as OptionLetter;
  if (!OPTION_LETTERS.includes(upper)) throw new Error(`Row ${row}: ${column} must be A, B, C or D`);
  return upper;
}

export function questionsFromCsv(text: string): Question[] {
  const records: Record<string, string>[] = parse(text, { columns: true, skip_empty_lines: true });

  return records
    .map((record, index) => {
      const row = index + 2;
      for (const column of REQUIRED_COLUMNS) {
        if (!record[column]) throw new Error(`Row ${row}: ${column} is missing`);
      }
      return {
        text: record.Question,
        number: parseInt(record.Level, 10) || index + 1,
        value: parseFloat(record.Value),
        safety: record.Safety?.toUpperCase() === "TRUE",
        answers: {
          A: record["Answer A"],
          B: record["Answer B"],
          C: record["Answer C"],
          D: record["Answer D"],
        },
        correctAnswer: letter(record["Correct Answer"], "Correct Answer", row),
        fiftyFifty: letter(record["Fifty-Fifty Answer"], "Fifty-Fifty Answer", row),
        questionNote: record["Question Notes"] ?? "",
        answerNote: record["Answer Notes"] ?? "",
      };
    })
    .sort((a, b) => a.number - b.number);
}
