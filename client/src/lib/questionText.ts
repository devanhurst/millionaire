// Hosts can put `<br>` (also `<br/>`, `<br />`) in question text to force a
// line break on the graphics. Everywhere else the tag is shown as a space.
const BREAK = /\s*<br\s*\/?>\s*/gi;

export const hasBreaks = (text: string) => new RegExp(BREAK.source, "i").test(text);

/** The question split at each `<br>`; always at least one line. */
export const questionLines = (text: string): string[] => {
  const lines = text.split(BREAK).map((line) => line.trim());
  return lines.some(Boolean) ? lines.filter(Boolean) : [""];
};

/** The question as one line of plain text, for lists and the control panel. */
export const plainQuestion = (text: string) => questionLines(text).join(" ");
