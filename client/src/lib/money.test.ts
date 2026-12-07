import { describe, expect, it } from "vitest";
import { formatMoney } from "./money";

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

  it("writes whole millions as MILLION when asked, whatever the currency", () => {
    expect(formatMoney(1000000, "USD", { million: true })).toBe("$1 MILLION");
    expect(formatMoney(1000000, "GBP", { million: true })).toBe("£1 MILLION");
    expect(formatMoney(10000000, "JPY", { million: true })).toBe("¥10 MILLION");
    expect(formatMoney(1500000, "USD", { million: true })).toBe("$1,500,000");
  });

  it("falls back to dollars for a code it doesn't know", () => {
    expect(formatMoney(100, "NOPE")).toBe("$100");
  });
});
