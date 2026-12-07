import { describe, expect, it } from "vitest";
import { formatMoney } from "./money";

describe("formatMoney", () => {
  it("writes dollars by default", () => {
    expect(formatMoney(64000)).toBe("$64,000");
    expect(formatMoney(1000000)).toBe("$1 MILLION");
  });

  it("writes whatever symbol the host typed, as is", () => {
    expect(formatMoney(500, "£")).toBe("£500");
    expect(formatMoney(32000, "€")).toBe("€32,000");
    expect(formatMoney(1000, "CA$")).toBe("CA$1,000");
    expect(formatMoney(250, "Kr ")).toBe("Kr 250");
    expect(formatMoney(250, "")).toBe("250");
  });

  it("writes whole millions as MILLION, whatever the symbol", () => {
    expect(formatMoney(1000000, "£")).toBe("£1 MILLION");
    expect(formatMoney(10000000, "¥")).toBe("¥10 MILLION");
    expect(formatMoney(1500000, "$")).toBe("$1,500,000");
  });
});
