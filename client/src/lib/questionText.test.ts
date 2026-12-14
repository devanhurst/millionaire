import { describe, expect, it } from "vitest";
import { hasBreaks, plainQuestion, questionLines } from "./questionText";

describe("questionText", () => {
  it("splits on br tags in any spelling", () => {
    expect(questionLines("One<br>two<BR/>three <br /> four")).toEqual(["One", "two", "three", "four"]);
  });
  it("leaves text without breaks alone", () => {
    expect(questionLines("Plain")).toEqual(["Plain"]);
    expect(hasBreaks("Plain")).toBe(false);
    expect(hasBreaks("a<br>b")).toBe(true);
  });
  it("copes with empty text and stray tags", () => {
    expect(questionLines("")).toEqual([""]);
    expect(questionLines("<br>")).toEqual([""]);
  });
  it("flattens to a single line", () => {
    expect(plainQuestion("a<br>b")).toBe("a b");
  });
});
