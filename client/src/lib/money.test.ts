import { describe, expect, it } from "vitest";
import { formatMoney, formatRung } from "./money";

describe("formatMoney", () => {
  it("writes dollars by default", () => {
    expect(formatMoney(64000)).toBe("$64,000");
    expect(formatMoney(1000000)).toBe("$1,000,000");
  });

  it("writes the chosen currency's symbol", () => {
    expect(formatMoney(500, "GBP")).toBe("£500");
    expect(formatMoney(32000, "EUR")).toBe("€32,000");
    // The narrow symbol: a Canadian game is played for dollars, not CA$.
    expect(formatMoney(1000, "CAD")).toBe("$1,000");
  });

  it("falls back to dollars for a code it doesn't know", () => {
    expect(formatMoney(100, "NOPE")).toBe("$100");
  });
});

describe("formatRung", () => {
  it("writes a top rung of exactly a million as MILLION, whatever the currency", () => {
    expect(formatRung(1000000, true, "USD")).toBe("$1 MILLION");
    expect(formatRung(1000000, true, "GBP")).toBe("£1 MILLION");
  });

  it("writes any other amount as a plain number", () => {
    expect(formatRung(1000000, false, "USD")).toBe("$1,000,000");
    expect(formatRung(2000000, true, "USD")).toBe("$2,000,000");
    expect(formatRung(10000000, true, "JPY")).toBe("¥10,000,000");
    expect(formatRung(500000, true, "USD")).toBe("$500,000");
  });
});
