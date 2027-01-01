import { describe, expect, it } from "vitest";
import { questionsFromCsv, questionsToCsv } from "./loadCsv";
import { ogiOgas } from "./questionStacks";

const HEADER =
  "Level,Value,Safety,Question,Answer A,Answer B,Answer C,Answer D,Correct Answer,Fifty-Fifty Answer,Question Notes,Answer Notes";

describe("questionsFromCsv", () => {
  it("parses rows and sorts them by level", () => {
    const csv = [
      HEADER,
      "2,200,FALSE,Second?,a,b,c,d,b,a,,",
      '1,100,true,"First, with a comma?",a,b,c,d,C,D,say it slowly,',
    ].join("\n");

    const [first, second] = questionsFromCsv(csv);

    expect(first).toMatchObject({
      number: 1,
      value: 100,
      safety: true,
      text: "First, with a comma?",
      correctAnswer: "C",
      fiftyFifty: "D",
      questionNote: "say it slowly",
    });
    expect(second).toMatchObject({ number: 2, safety: false, correctAnswer: "B", fiftyFifty: "A" });
  });

  it("leaves the 50:50 answer empty when the column is blank", () => {
    const csv = [HEADER, "1,100,FALSE,Q,a,b,c,d,C,,,"].join("\n");
    expect(questionsFromCsv(csv)[0].fiftyFifty).toBe("");
  });

  it("names the row and column that is missing", () => {
    const csv = [HEADER, "1,100,FALSE,,a,b,c,d,C,D,,"].join("\n");
    expect(() => questionsFromCsv(csv)).toThrow("Row 2: Question is missing");
  });

  it("rejects an answer letter outside A–D", () => {
    const csv = [HEADER, "1,100,FALSE,Q?,a,b,c,d,E,D,,"].join("\n");
    expect(() => questionsFromCsv(csv)).toThrow("Row 2: Correct Answer must be A, B, C or D");
  });

  it("reads back an unfinished set, blanks and all", () => {
    const blank = { ...ogiOgas[1], text: "", answers: { A: "", B: "", C: "", D: "" }, correctAnswer: "A" as const, fiftyFifty: "" as const };
    const stack = [ogiOgas[0], blank];
    expect(questionsFromCsv(questionsToCsv(stack))).toEqual(stack);
  });

  it("reads back what it writes", () => {
    const tricky = {
      ...ogiOgas[0],
      text: 'A "quoted", comma\nand newline?',
      questionNote: "",
      answerNote: "notes, with commas",
    };
    const stack = [tricky, ...ogiOgas.slice(1)];
    expect(questionsFromCsv(questionsToCsv(stack))).toEqual(stack);
  });
});
